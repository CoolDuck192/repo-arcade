FROM docker.io/axllent/mailpit@sha256:c77114b22db59fa1ce39612a85f000fd078fc518d8f75283310b7b08a54ade77 AS smtp
FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/getfider/fider@sha256:814f07c375e603915f52dd5f001c80aefef30e99af6741a92b59a8ccd36510eb
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
COPY --from=smtp /mailpit /usr/local/bin/mailpit
USER 0:0
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends postgresql && rm -rf /var/lib/apt/lists/*
ENTRYPOINT ["sleep","infinity"]
