FROM alpine:3.20
ARG TARGETARCH
RUN apk add --no-cache curl unzip ca-certificates \
 && case "$TARGETARCH" in arm64) A=arm64-v8a;; *) A=64;; esac \
 && curl -fsSL -o /tmp/xray.zip https://github.com/XTLS/Xray-core/releases/latest/download/Xray-linux-$A.zip \
 && unzip -o /tmp/xray.zip xray -d /usr/local/bin \
 && chmod +x /usr/local/bin/xray \
 && rm -f /tmp/xray.zip
COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh
EXPOSE 8080
ENTRYPOINT ["/entrypoint.sh"]
