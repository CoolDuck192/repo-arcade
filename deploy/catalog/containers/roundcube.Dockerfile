FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM docker.io/roundcube/roundcubemail@sha256:d603c264a7d679808b61470e5f7a42377edb1958eee2f18c3f72f9006cd3cadf
USER 0:0
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
RUN mkdir -p /etc /tmp /root && chmod 1777 /tmp && (grep -q ^root: /etc/passwd || echo root:x:0:0:root:/root:/bin/sh >> /etc/passwd)
ENTRYPOINT ["/bin/sleep","infinity"]
