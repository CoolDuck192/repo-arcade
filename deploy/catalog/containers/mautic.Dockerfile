FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/mautic/mautic@sha256:a107d9893aaf600a22ce277aa6475c85c0ef7be3978bc2c38ca6d075e3cee1ac
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
