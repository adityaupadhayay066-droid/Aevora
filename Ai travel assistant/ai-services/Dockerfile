FROM python:3.11-slim-bookworm

WORKDIR /app

# Install curl for healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create dedicated non-root application user
RUN useradd -m -u 1000 appuser

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

# Keep application code and base model artifacts read-only; only rag_uploads is writable
RUN mkdir -p /app/rag_uploads /app/rag_storage && \
    chown -R root:appuser /app && \
    chmod -R a-w /app && \
    chmod -R u+rX,g+rX /app && \
    chown -R appuser:appuser /app/rag_uploads /app/rag_storage && \
    chmod 750 /app/rag_uploads /app/rag_storage

USER appuser

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS http://127.0.0.1:8000/health/ready || exit 1

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--proxy-headers"]
