FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM docker.io/thelounge/thelounge@sha256:18b2ba88d5eba25f3a2604e4eb9b9c40e7130d2495eb149410d9282f69a710f0
USER 0:0
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
RUN mkdir -p /etc /tmp /root && chmod 1777 /tmp && (grep -q ^root: /etc/passwd || echo root:x:0:0:root:/root:/bin/sh >> /etc/passwd)
ENTRYPOINT ["/bin/sleep","infinity"]
