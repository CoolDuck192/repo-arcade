FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/snipe/snipe-it@sha256:778523b1038836650909a57948979f96a1ef7e946ecda4749be76350f76a7c03
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
