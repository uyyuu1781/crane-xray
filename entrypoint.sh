#!/bin/sh
set -e
: "${UUID:?UUID env required}"
cat > /tmp/config.json <<JSON
{
  "log": {"loglevel": "warning"},
  "inbounds": [{
    "port": 8080,
    "protocol": "vless",
    "settings": {"clients": [{"id": "$UUID"}], "decryption": "none"},
    "streamSettings": {"network": "ws", "wsSettings": {"path": "/tk-rail"}}
  }],
  "outbounds": [{"protocol": "freedom"}]
}
JSON
exec /usr/local/bin/xray run -c /tmp/config.json
