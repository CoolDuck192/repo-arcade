FROM docker.io/library/alpine@sha256:9db2934886712d877c932e07249c75a59e6ca27adfbccc05261987a17bef2d63
RUN apk add --no-cache ca-certificates unzip && adduser -D -u 10001 arcade
WORKDIR /app
ADD --checksum=sha256:1e36956cd0bffa047fc62974cb42d190964eb33658952c9dbf9bd3aa3d5b3d2f https://ganigeorgiev.com/meta/pocketbase/pocketbase/download/v0.43.1/pocketbase_0.43.1_linux_amd64.zip /tmp/pb.zip
RUN unzip /tmp/pb.zip pocketbase && chmod 755 pocketbase && chown arcade:arcade /app && rm /tmp/pb.zip
USER arcade
EXPOSE 8090
ENTRYPOINT ["/app/pocketbase","serve","--http=0.0.0.0:8090"]
