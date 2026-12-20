FROM golang:1.26-alpine AS gateway
WORKDIR /src
COPY deploy/gateway/ .
RUN CGO_ENABLED=0 go test && CGO_ENABLED=0 go build -trimpath -o /gate .

FROM node:24-bookworm-slim AS client
WORKDIR /client
RUN npm install --no-audit --no-fund --ignore-scripts three@0.187.0

FROM python:3.12-slim-bookworm AS models
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1 \
    OMP_NUM_THREADS=2 OPENBLAS_NUM_THREADS=2 TF_NUM_INTRAOP_THREADS=2 TF_NUM_INTEROP_THREADS=1 \
    GNM_CACHE_DIR=/models GNM_PREDICTION_CACHE_DIR=/models/prediction
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates libgl1 libglib2.0-0 libllvm15 ffmpeg && rm -rf /var/lib/apt/lists/*
ARG GNM_REF=90ba15b0d4ab97c32414a363463f66e8e9215b18
WORKDIR /opt/gnm
RUN git init -q && git remote add origin https://github.com/google/GNM.git && \
    git fetch --depth=1 --filter=blob:none origin "$GNM_REF" && \
    git checkout --detach FETCH_HEAD && test "$(git rev-parse HEAD)" = "$GNM_REF" && \
    pip install ".[predict-all]" fastapi uvicorn python-multipart huggingface-hub
FROM models
WORKDIR /app
COPY --from=client /client/node_modules/three/build/three.*.js ./static/
COPY --from=client /client/node_modules/three/LICENSE ./static/THREE-LICENSE
COPY --from=gateway /gate /usr/local/bin/arcade-gate
COPY deploy/gnm/app/ ./
RUN mkdir -p /models && chown -R 1000:1000 /models /app && \
    python -c "from gnm.shape import gnm_numpy, semantic_sampler; from gnm.prediction.predictors import gmr, landmarks"
USER 1000
ENV HOME=/tmp APP_ID=gnm PORT=10000
EXPOSE 10000
ENTRYPOINT ["/usr/local/bin/arcade-gate"]
CMD ["python","-m","uvicorn","main:app","--host","127.0.0.1","--port","8000"]
