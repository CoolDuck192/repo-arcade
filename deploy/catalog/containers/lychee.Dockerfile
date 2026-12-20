FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM ghcr.io/lycheeorg/lychee@sha256:7058152efd73a1132f4f8fa50c4518cef4255a6c58ee320aa9bbaf32a2f8c169
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
