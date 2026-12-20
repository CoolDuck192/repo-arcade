FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM ghcr.io/tt-rss/tt-rss@sha256:3727542b051ac1ac7918962dab4ced4a17dfd66a318aa32c726f07b95c1c6f42
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
