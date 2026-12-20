FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM ghcr.io/crazy-max/flarum@sha256:db3a4edbbbaaa9b9d74e17ae9999f41c59a37929ed93aa6d6947a2c0342ba2c3
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
