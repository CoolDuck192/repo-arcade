FROM docker.io/library/caddy@sha256:fc9cbc100585871d18d4e451cca7021785c90a7006087427ae5ceb3e4efe6424 AS proxy
FROM docker.io/shlinkio/shlink-web-client@sha256:4b22fbbd02d3e574461f432d55dce6ca001147f63524f82ebfa5f76e599f877e AS web
FROM docker.io/library/busybox@sha256:8e1583798af916163dec33ee7e85cbec10935e789245ae6a119fe944ad6457e3 AS shell
FROM docker.io/shlinkio/shlink@sha256:2c26d312cad2cd394b3c8bf199c2914c71b116bf77fad40e16aac02564c016a1
USER 0:0
COPY --from=shell /bin/busybox /bin/busybox
RUN ["/bin/busybox","--install","-s","/bin"]
RUN mkdir -p /etc /tmp /root && chmod 1777 /tmp && (grep -q ^root: /etc/passwd || echo root:x:0:0:root:/root:/bin/sh >> /etc/passwd)
ENTRYPOINT ["/bin/sleep","infinity"]
USER 0:0
COPY --from=proxy /usr/bin/caddy /usr/local/bin/arcade-caddy
COPY --from=web /usr/share/nginx/html /srv/arcade
