FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/linuxserver/grocy@sha256:553f58ca462b211f00395a7cd5511810363bae547b6a5afa4f00561c37dc0306
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
