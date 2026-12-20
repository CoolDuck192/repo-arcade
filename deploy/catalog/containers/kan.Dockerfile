FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM ghcr.io/kanbn/kan@sha256:f216bd7ebd190f78d8ff1da079c1ad42ec84f952d30e388105fb015243217821
USER root
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
ENTRYPOINT ["/bin/sleep","infinity"]
