FROM docker.io/library/alpine@sha256:9db2934886712d877c932e07249c75a59e6ca27adfbccc05261987a17bef2d63
RUN apk add --no-cache ca-certificates git git-lfs su-exec && adduser -D -h /data git
ADD --checksum=sha256:f9188d197d6ec5100165100a12ba71612e86f3dba772ad99eebc897c439fe79a https://code.forgejo.org/forgejo/forgejo/releases/download/v17.0.3/forgejo-17.0.3-linux-amd64 /bin/forgejo
RUN chmod 755 /bin/forgejo && mkdir -p /readeck /data && chown -R git:git /readeck /data
WORKDIR /data
ENTRYPOINT ["sleep","infinity"]
