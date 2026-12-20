FROM docker.io/amir20/dozzle@sha256:0e06cdeceaeae483ef5cbd373f1350a129fc4e69d32b6e4c3248017694ca7d52 AS dozzle
FROM docker.io/library/node@sha256:b44e0a7ec392495ac86efbc9de372f1924e45c4921257ff8692af039930cd2bb
USER 0:0
COPY --from=dozzle /dozzle /dozzle
RUN mkdir -p /data && chown node:node /data
ENTRYPOINT ["sleep","infinity"]
