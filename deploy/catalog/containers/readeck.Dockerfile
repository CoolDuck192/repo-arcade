FROM docker.io/library/alpine@sha256:9db2934886712d877c932e07249c75a59e6ca27adfbccc05261987a17bef2d63
RUN apk add --no-cache ca-certificates git git-lfs su-exec && adduser -D -h /data git
RUN mkdir -p /readeck /data && chown -R git:git /readeck /data
WORKDIR /readeck
ENTRYPOINT ["sleep","infinity"]
