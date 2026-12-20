FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/wallabag/wallabag@sha256:5b1247f7fe613268b7eefffc194455563e54cf3e88863176bb03e3c76c7c7d2c
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
