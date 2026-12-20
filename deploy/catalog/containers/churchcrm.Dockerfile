FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/churchcrm/crm@sha256:424ac9136a5ccd4020052adf7b9ecf4cdfb229ab8fe48bfb7f5d3ff4d6257f1e
USER 0:0
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
