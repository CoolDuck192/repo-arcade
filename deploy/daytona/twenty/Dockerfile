FROM docker.io/twentycrm/twenty@sha256:e222905e57d1264f295e00c8e50b0a4e70b394a8878219c78dce6c2d71d5ed0e
USER root
RUN apk add --no-cache postgresql18 postgresql18-contrib redis su-exec curl bash
COPY start.sh /opt/arcade-start.sh
ENTRYPOINT ["sleep","infinity"]
