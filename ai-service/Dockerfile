FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update \
    && apt-get upgrade -y --no-install-recommends \
    && rm -rf /var/lib/apt/lists/* \
    && groupadd --system --gid 10001 smartcare \
    && useradd --system --uid 10001 --gid smartcare --home-dir /app --shell /usr/sbin/nologin smartcare

COPY requirements.txt .
RUN pip install --no-cache-dir --require-hashes -r requirements.txt

COPY --chown=smartcare:smartcare app ./app
COPY --chown=smartcare:smartcare data/symptom_training_set.json ./app/data/symptom_training_set.json
RUN mkdir -p /app/data/uploads && chown -R smartcare:smartcare /app/data

USER smartcare

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
    CMD ["sh", "-c", "python -c \"import os, urllib.request; urllib.request.urlopen(f'http://127.0.0.1:{os.getenv(\\\"PORT\\\", \\\"8000\\\")}/health', timeout=3)\""]

CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port \"${PORT:-8000}\" --http h11 --proxy-headers --forwarded-allow-ips='*'"]
