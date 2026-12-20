FROM ghcr.io/immich-app/postgres@sha256:144b4be6d13f09516a9044244f1bf12c0719146540a532b946eb469ffa913a1c AS pg
FROM ghcr.io/immich-app/immich-server@sha256:be19f9297929c2cc44693ec9740d58ea005bdbd18b3de9a60e63716c62e1550b
USER root
ENV DEBIAN_FRONTEND=noninteractive
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates
RUN echo "create_main_cluster = false" > /etc/postgresql-common/createcluster.conf && apt-get update && apt-get install -y --no-install-recommends postgresql-19 postgresql-19-pgvector redis-server && rm -rf /var/lib/apt/lists/*
COPY --from=pg /usr/lib/postgresql/19/lib/vchord.so /usr/lib/postgresql/19/lib/
COPY --from=pg /usr/share/postgresql/19/extension/vchord* /usr/share/postgresql/19/extension/
COPY start.sh /opt/arcade-start.sh
ENTRYPOINT ["sleep","infinity"]
