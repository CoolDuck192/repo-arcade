FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/pydio/cells@sha256:3d2abf486c61bba816061c073b32d0c0eabdfdb6dec6a87106c149e72cabab18
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
