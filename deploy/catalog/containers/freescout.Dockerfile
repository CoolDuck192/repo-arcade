FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM ghcr.io/etkecc/freescout@sha256:f112e5378a152fe74df912327253d7d9c7c8d863136bb6b9947946770125ae35
USER 0:0
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
RUN mkdir -p /etc /tmp /root && chmod 1777 /tmp && (grep -q ^root: /etc/passwd || echo root:x:0:0:root:/root:/bin/sh >> /etc/passwd)
ENTRYPOINT ["/bin/sleep","infinity"]
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
