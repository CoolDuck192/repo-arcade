FROM golang:1.26-alpine AS gateway
WORKDIR /src
COPY deploy/gateway/ .
RUN CGO_ENABLED=0 go test && CGO_ENABLED=0 go build -trimpath -o /gate .

# ghcr.io/immich-app/immich-server:v4.0.0, linux/amd64
FROM ghcr.io/immich-app/immich-server@sha256:be19f9297929c2cc44693ec9740d58ea005bdbd18b3de9a60e63716c62e1550b
COPY --from=gateway /gate /usr/local/bin/arcade-gate
ENV PORT=10000 APP_ID=immich
EXPOSE 10000
ENTRYPOINT ["/usr/local/bin/arcade-gate"]
CMD ["tini","--","/bin/bash","-c","start.sh"]
