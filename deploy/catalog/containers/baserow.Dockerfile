FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/baserow/baserow@sha256:e1d357dda29263d323a3b74109fb3a3c702130e158911a6296040ac85740ab6e
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
