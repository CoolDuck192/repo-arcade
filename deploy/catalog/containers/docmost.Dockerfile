FROM docker.io/docmost/docmost@sha256:57a95c86f2a3f5261bc041ac91e650b2efa7a37315b2ed61dea90c15406697c0 AS app
FROM docker.io/library/node@sha256:b44e0a7ec392495ac86efbc9de372f1924e45c4921257ff8692af039930cd2bb
COPY --from=app /app /app
WORKDIR /app/apps/server
ENV NODE_ENV=production
USER 0:0
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends postgresql redis-server && rm -rf /var/lib/apt/lists/*
ENTRYPOINT ["sleep","infinity"]
