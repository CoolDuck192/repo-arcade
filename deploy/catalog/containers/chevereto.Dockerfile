FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/chevereto/chevereto@sha256:d1f49fcba9e57b487d2497fc85d7b3249ef939f7f2221d7d0536c82bc4a574ce
USER 0:0
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
