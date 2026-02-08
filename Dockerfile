# Stage 1 — Build frontend
FROM node:20-alpine AS frontend-build
WORKDIR /build
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2 — Runtime
FROM python:3.12-slim
WORKDIR /app

# Create non-root user and writable directories for named volumes
RUN groupadd -g 1000 goes && useradd -u 1000 -g goes -s /bin/false goes \
    && mkdir -p /data/db /data/thumbnails \
    && chown -R goes:goes /data

# Install Python dependencies
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend source
COPY backend/ ./

# Copy built frontend from stage 1
COPY --from=frontend-build /build/dist /app/frontend/dist

ENV GOES_FRONTEND_DIST=/app/frontend/dist

USER goes
EXPOSE 8080 8125/udp

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
