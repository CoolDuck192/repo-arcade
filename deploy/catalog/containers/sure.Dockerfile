FROM ghcr.io/we-promise/sure@sha256:cb5923f0f2a0dedf3e5d39d370203a61ce136cfdad98b7decba39c87dfae0e93
USER 0:0
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends postgresql redis-server && rm -rf /var/lib/apt/lists/*
ENTRYPOINT ["sleep","infinity"]
