FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM docker.io/miniflux/miniflux@sha256:ae635713c6458777aa75d4f253269acb26075de0267bae024b7f161b2a20300e
USER root
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
ENTRYPOINT ["/bin/sleep","infinity"]
