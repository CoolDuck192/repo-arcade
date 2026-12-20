FROM docker.io/library/node@sha256:b44e0a7ec392495ac86efbc9de372f1924e45c4921257ff8692af039930cd2bb
USER 0:0
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends postgresql redis-server && rm -rf /var/lib/apt/lists/*
ENTRYPOINT ["sleep","infinity"]
