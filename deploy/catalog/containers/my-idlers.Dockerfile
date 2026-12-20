FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM ghcr.io/cp6/my-idlers@sha256:37e12dd698f003e31e0aeb4e4c09b094c8f90431d3cd4c5d0d8b273c265ddb52
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
