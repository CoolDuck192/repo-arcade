FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM ghcr.io/go-shiori/shiori@sha256:36b8aa7db6a55979dd591f6520c22e7935ff136ba7028355c76235928d959e59
USER 0:0
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
RUN mkdir -p /etc /tmp /root && chmod 1777 /tmp && (grep -q ^root: /etc/passwd || echo root:x:0:0:root:/root:/bin/sh >> /etc/passwd)
ENTRYPOINT ["/bin/sleep","infinity"]
