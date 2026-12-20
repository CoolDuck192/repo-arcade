FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM docker.io/pocketid/pocket-id@sha256:91b542c2f693d83c27039ba033d0ad4125ff9ce6a08108d9921358b1ad77ce5d
USER root
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
ENTRYPOINT ["/bin/sleep","infinity"]
