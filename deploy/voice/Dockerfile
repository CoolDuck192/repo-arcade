FROM golang:1.26-alpine AS gateway
WORKDIR /src
COPY deploy/gateway/ .
RUN CGO_ENABLED=0 go test && CGO_ENABLED=0 go build -trimpath -o /gate .

# ghcr.io/debpalash/voicestudio:0.6.1, linux/amd64
FROM ghcr.io/debpalash/voicestudio@sha256:5406f2acb18e78553b3339f08568965a24ed663c992e13d298f8b8623237a9c3
COPY --from=gateway /gate /usr/local/bin/arcade-gate
ENV PORT=10000 APP_ID=voice
EXPOSE 10000
ENTRYPOINT ["/usr/local/bin/arcade-gate"]
CMD ["python3","backend/docker_entrypoint.py","--host","127.0.0.1","--port","3900"]
