# For full Web Console + SQL in Docker, use the root Dockerfile / docker-compose.yml
FROM python:3.12-slim
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
      libltdl7 \
      libkrb5-3 \
      libgssapi-krb5-2 && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
RUN mkdir -p /data
ENV ECHOEARTH_DB_PATH=/data/echoearth.db
EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
