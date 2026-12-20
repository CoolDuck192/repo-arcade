FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/library/monica@sha256:e8727399e0d461a826152ac5b58a844ff848abe46b5fa53544c412b768b6160f
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
