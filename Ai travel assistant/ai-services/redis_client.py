import asyncio
import hashlib
import json
import logging
import os
import time
import uuid
from typing import Any, Optional

import redis.asyncio as aioredis

logger = logging.getLogger(__name__)

_redis_client: Optional[aioredis.Redis] = None
_redis_loop: Optional[asyncio.AbstractEventLoop] = None

_metrics = {
    "hits": 0,
    "misses": 0,
    "sets": 0,
    "invalidations": 0,
    "errors": 0,
}

_RELEASE_LOCK_LUA = """
if redis.call("get", KEYS[1]) == ARGV[1] then
    return redis.call("del", KEYS[1])
else
    return 0
end
"""

_RATE_LIMIT_LUA = """
local current = redis.call("incr", KEYS[1])
if current == 1 then
    redis.call("expire", KEYS[1], tonumber(ARGV[1]))
end
local ttl = redis.call("ttl", KEYS[1])
return {current, ttl}
"""


def get_redis_url() -> str:
    return os.getenv("REDIS_URL", "redis://localhost:6379/0").strip()


def normalize_part(val: Any) -> str:
    if val is None:
        return ""
    return " ".join(str(val).strip().lower().split())


def make_cache_key(prefix: str, *parts: Any, payload: Optional[dict] = None) -> str:
    clean_parts = [normalize_part(p) for p in parts if p is not None and str(p).strip() != ""]
    if payload is not None:
        serialized = json.dumps(payload, sort_keys=True, default=str)
        digest = hashlib.sha256(serialized.encode("utf-8")).hexdigest()[:20]
        clean_parts.append(digest)
    suffix = ":".join(clean_parts) if clean_parts else "default"
    return f"{prefix}:{suffix}"


async def _ensure_client_for_current_loop() -> Optional[aioredis.Redis]:
    """Return active Redis client if bound to current running event loop; otherwise re-initialize safely."""
    global _redis_client, _redis_loop
    try:
        current_loop = asyncio.get_running_loop()
    except RuntimeError:
        current_loop = None

    if _redis_client is not None:
        if _redis_loop is current_loop and (current_loop is None or not current_loop.is_closed()):
            return _redis_client
        # Event loop changed or closed (e.g., across TestClient/asyncio.run contexts): discard stale handle
        if _redis_loop is not None and not _redis_loop.is_closed() and _redis_loop is current_loop:
            try:
                await _redis_client.aclose()
            except Exception:
                pass
        _redis_client = None
        _redis_loop = None
    return None


async def init_redis() -> Optional[aioredis.Redis]:
    """Initialize singleton async Redis client pool at FastAPI startup."""
    global _redis_client, _redis_loop
    existing = await _ensure_client_for_current_loop()
    if existing is not None:
        return existing

    redis_url = get_redis_url()
    connect_timeout = float(os.getenv("REDIS_CONNECT_TIMEOUT", "3"))
    socket_timeout = float(os.getenv("REDIS_SOCKET_TIMEOUT", "3"))

    try:
        current_loop = asyncio.get_running_loop()
        client = aioredis.from_url(
            redis_url,
            encoding="utf-8",
            decode_responses=True,
            socket_connect_timeout=connect_timeout,
            socket_timeout=socket_timeout,
            health_check_interval=30,
            max_connections=30,
        )
        await client.ping()
        _redis_client = client
        _redis_loop = current_loop
        logger.info("Connected to Redis successfully via redis.asyncio.")
        return _redis_client
    except Exception as exc:
        _metrics["errors"] += 1
        logger.warning(f"Redis initialization warning (continuing with graceful fallback): {type(exc).__name__}")
        _redis_client = None
        _redis_loop = None
        return None


async def close_redis() -> None:
    """Close singleton Redis client pool cleanly during FastAPI shutdown."""
    global _redis_client, _redis_loop
    if _redis_client is not None:
        try:
            current_loop = asyncio.get_running_loop()
            if _redis_loop is current_loop or _redis_loop is None:
                await _redis_client.aclose()
            logger.info("Closed FastAPI Redis connection pool.")
        except Exception as exc:
            logger.warning(f"Error closing Redis client: {type(exc).__name__}")
        finally:
            _redis_client = None
            _redis_loop = None


def get_redis() -> Optional[aioredis.Redis]:
    if _redis_client is None:
        return None
    try:
        current_loop = asyncio.get_running_loop()
        if _redis_loop is not None and _redis_loop is not current_loop:
            return None
    except RuntimeError:
        pass
    return _redis_client


def get_redis_metrics() -> dict:
    total_reads = _metrics["hits"] + _metrics["misses"]
    hit_ratio = round((_metrics["hits"] / total_reads) * 100.0, 2) if total_reads > 0 else 0.0
    return {
        **_metrics,
        "hit_ratio_percent": hit_ratio,
    }


async def check_redis_health() -> dict:
    client = await init_redis()
    if client is None:
        return {
            "status": "degraded",
            "connected": False,
            "latency_ms": None,
            "metrics": get_redis_metrics(),
        }
    t0 = time.perf_counter()
    try:
        pong = await client.ping()
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "status": "ok" if pong else "degraded",
            "connected": bool(pong),
            "latency_ms": latency_ms,
            "metrics": get_redis_metrics(),
        }
    except Exception:
        _metrics["errors"] += 1
        return {
            "status": "degraded",
            "connected": False,
            "latency_ms": None,
            "metrics": get_redis_metrics(),
        }


async def cache_get_json(key: str) -> Optional[Any]:
    client = await _ensure_client_for_current_loop()
    if client is None:
        client = await init_redis()
    if client is None:
        return None
    try:
        raw = await client.get(key)
        if raw is None:
            _metrics["misses"] += 1
            return None
        _metrics["hits"] += 1
        return json.loads(raw)
    except Exception:
        _metrics["errors"] += 1
        return None


async def cache_set_json(key: str, value: Any, ttl_seconds: int) -> bool:
    client = await _ensure_client_for_current_loop()
    if client is None:
        client = await init_redis()
    if client is None or ttl_seconds <= 0:
        return False
    try:
        await client.set(key, json.dumps(value, default=str), ex=int(ttl_seconds))
        _metrics["sets"] += 1
        return True
    except Exception:
        _metrics["errors"] += 1
        return False


async def cache_delete_pattern(pattern: str) -> int:
    client = await _ensure_client_for_current_loop()
    if client is None:
        client = await init_redis()
    if client is None:
        return 0
    try:
        deleted = 0
        batch = []
        async for k in client.scan_iter(match=pattern, count=100):
            batch.append(k)
            if len(batch) >= 100:
                deleted += await client.delete(*batch)
                batch.clear()
        if batch:
            deleted += await client.delete(*batch)
        _metrics["invalidations"] += deleted
        return deleted
    except Exception:
        _metrics["errors"] += 1
        return 0


async def acquire_lock(lock_key: str, ttl_seconds: int = 8) -> Optional[str]:
    """Acquire a short-lived distributed lock (SET NX EX) to prevent cache stampedes."""
    client = await _ensure_client_for_current_loop()
    if client is None:
        client = await init_redis()
    if client is None:
        return None
    token = uuid.uuid4().hex
    try:
        ok = await client.set(lock_key, token, nx=True, ex=int(ttl_seconds))
        return token if ok else None
    except Exception:
        _metrics["errors"] += 1
        return None


async def release_lock(lock_key: str, token: Optional[str]) -> None:
    client = await _ensure_client_for_current_loop()
    if client is None or not token:
        return
    try:
        await client.eval(_RELEASE_LOCK_LUA, 1, lock_key, token)
    except Exception:
        _metrics["errors"] += 1


async def check_rate_limit(key: str, max_requests: int, window_seconds: int) -> tuple[bool, int, int]:
    """
    Atomic sliding/fixed window counter in Redis.
    Returns (allowed, current_count, ttl_seconds).
    """
    client = await _ensure_client_for_current_loop()
    if client is None:
        client = await init_redis()
    if client is None:
        return False, 0, window_seconds
    try:
        res = await client.eval(_RATE_LIMIT_LUA, 1, key, int(window_seconds))
        count = int(res[0])
        ttl = max(1, int(res[1]))
        return count <= max_requests, count, ttl
    except Exception:
        _metrics["errors"] += 1
        return False, 0, window_seconds
