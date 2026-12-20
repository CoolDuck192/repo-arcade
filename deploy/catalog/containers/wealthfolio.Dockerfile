FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM docker.io/wealthfolio/wealthfolio@sha256:de81c74af1e16ab08287f9f0dde8fcf250419ba333e09ee9eeaa08a3115d0434
USER root
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
ENTRYPOINT ["/bin/sleep","infinity"]
USER 0:0
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
