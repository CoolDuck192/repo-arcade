FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM ghcr.io/webdecoy/fcaptcha@sha256:6019a3183a793a1f13f880e4881a50804ddbf19d80e0ae35c5d69f9e0e87c04e
USER root
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
ENTRYPOINT ["/bin/sleep","infinity"]
USER 0:0
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
