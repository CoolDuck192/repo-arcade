FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/mrmn/pdfding@sha256:e05e772fa3bb29e4e73f7a89e8a1fcd5e86dfed1c3c898551c3afa4ae28ff2a9
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
