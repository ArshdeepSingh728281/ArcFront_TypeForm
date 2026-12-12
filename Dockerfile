FROM node:22-bookworm-slim AS web
WORKDIR /web
COPY frontend/nextapp/package*.json ./
RUN npm ci --legacy-peer-deps
COPY frontend/nextapp/ .
RUN npm run build

FROM python:3.13-slim
WORKDIR /app
COPY backend/requirements.txt backend/
RUN pip install --no-cache-dir -r backend/requirements.txt && mkdir /data
COPY backend/ backend/
COPY --from=web /web/out frontend/nextapp/out
ENV DB_PATH=/data/forms.db PORT=8000
EXPOSE 8000
CMD ["sh","-c","exec python -m uvicorn backend.main:app --host 0.0.0.0 --port $PORT"]
