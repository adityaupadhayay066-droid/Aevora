import os
import asyncio
from fastapi.testclient import TestClient

from main import app, INTERNAL_SERVICE_KEY
import redis_client


def _auth_headers():
    key = INTERNAL_SERVICE_KEY or os.getenv("INTERNAL_SERVICE_KEY", "")
    return {"X-Internal-Service-Key": key}


def test_fastapi_health_includes_redis():
    with TestClient(app) as client:
        res = client.get("/health")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert "redis" in body
        assert body["redis"]["connected"] is True
        assert body["redis"]["status"] == "ok"


def test_cache_metrics_endpoint():
    with TestClient(app) as client:
        res = client.get("/cache/metrics", headers=_auth_headers())
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert "metrics" in body
        assert "hits" in body["metrics"]
        assert "misses" in body["metrics"]


def test_optimize_route_cache_hit_and_miss():
    asyncio.run(redis_client.cache_delete_pattern("cache:routes:opt:ndls:tata:time*"))
    with TestClient(app) as client:
        payload = {"source": "NDLS", "destination": "TATA", "preference": "time"}

        res1 = client.post("/optimize-route", json=payload, headers=_auth_headers())
        assert res1.status_code == 200
        misses_after_1 = redis_client.get_redis_metrics()["misses"]

        res2 = client.post("/optimize-route", json=payload, headers=_auth_headers())
        assert res2.status_code == 200
        assert res2.json() == res1.json()
        hits_after_2 = redis_client.get_redis_metrics()["hits"]
        assert hits_after_2 >= 1
        assert misses_after_1 >= 1


def test_food_and_public_chat_caching():
    asyncio.run(redis_client.cache_delete_pattern("cache:ai:food:*"))
    asyncio.run(redis_client.cache_delete_pattern("cache:ai:chat:*"))
    with TestClient(app) as client:
        food_payload = {
            "destination": "Bhubaneswar",
            "budget": "Medium",
            "travel_mode": "Train",
            "duration": 4.0,
            "travelers": 2,
            "is_student": False,
        }
        f1 = client.post("/recommend-food", json=food_payload, headers=_auth_headers())
        assert f1.status_code == 200
        hits_before_food = redis_client.get_redis_metrics()["hits"]
        f2 = client.post("/recommend-food", json=food_payload, headers=_auth_headers())
        assert f2.status_code == 200
        assert f2.json() == f1.json()
        assert redis_client.get_redis_metrics()["hits"] > hits_before_food

        chat_payload = {"message": "Hello assistant", "user_id": 1}
        c1 = client.post("/chat", json=chat_payload, headers=_auth_headers())
        assert c1.status_code == 200
        hits_before_chat = redis_client.get_redis_metrics()["hits"]
        c2 = client.post("/chat", json=chat_payload, headers=_auth_headers())
        assert c2.status_code == 200
        assert c2.json() == c1.json()
        assert redis_client.get_redis_metrics()["hits"] > hits_before_chat


def test_distributed_lock_and_rate_limit():
    async def _run():
        await redis_client.init_redis()
        tok1 = await redis_client.acquire_lock("lock:test:stampede", ttl_seconds=5)
        assert tok1 is not None
        tok2 = await redis_client.acquire_lock("lock:test:stampede", ttl_seconds=5)
        assert tok2 is None, "Concurrent lock acquisition must be blocked"
        await redis_client.release_lock("lock:test:stampede", tok1)
        tok3 = await redis_client.acquire_lock("lock:test:stampede", ttl_seconds=5)
        assert tok3 is not None
        await redis_client.release_lock("lock:test:stampede", tok3)

        # Rate limit check
        rl_key = "ratelimit:test:fastapi"
        client = redis_client.get_redis()
        if client:
            await client.delete(rl_key)
        ok1, c1, _ = await redis_client.check_rate_limit(rl_key, max_requests=2, window_seconds=10)
        ok2, c2, _ = await redis_client.check_rate_limit(rl_key, max_requests=2, window_seconds=10)
        ok3, c3, _ = await redis_client.check_rate_limit(rl_key, max_requests=2, window_seconds=10)
        assert ok1 is True and c1 == 1
        assert ok2 is True and c2 == 2
        assert ok3 is False and c3 == 3
        if client:
            await client.delete(rl_key)
        await redis_client.close_redis()

    asyncio.run(_run())


def test_redis_graceful_outage_fallback():
    async def _run():
        await redis_client.close_redis()
        assert await redis_client.cache_get_json("cache:routes:nonexistent") is None
        health = await redis_client.check_redis_health()
        # Even if closed, init_redis either reconnects cleanly or reports degraded without crashing
        assert health["status"] in ("ok", "degraded")

    asyncio.run(_run())
