FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/joplin/server@sha256:056c4c1fbbcf80ca2c76175a26773b0cda3d139be06d88b932870f4e73aef3c9
USER 0:0
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
