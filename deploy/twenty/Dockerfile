FROM golang:1.26-alpine AS gateway
WORKDIR /src
COPY deploy/gateway/ .
RUN CGO_ENABLED=0 go test && CGO_ENABLED=0 go build -trimpath -o /gate .

# docker.io/twentycrm/twenty:v2.74.0, linux/amd64
FROM docker.io/twentycrm/twenty@sha256:e222905e57d1264f295e00c8e50b0a4e70b394a8878219c78dce6c2d71d5ed0e
COPY --from=gateway /gate /usr/local/bin/arcade-gate
ENV PORT=10000 APP_ID=twenty
EXPOSE 10000
ENTRYPOINT ["/usr/local/bin/arcade-gate"]
CMD ["/app/entrypoint.sh","node","dist/main"]
