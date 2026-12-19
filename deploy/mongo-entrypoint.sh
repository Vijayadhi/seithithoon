#!/bin/bash
set -eu
if [ ! -f /data/configdb/keyfile ]; then
  openssl rand -base64 756 > /data/configdb/keyfile
fi
chmod 400 /data/configdb/keyfile
chown mongodb:mongodb /data/configdb/keyfile
exec /usr/local/bin/docker-entrypoint.sh mongod --replSet rs0 --keyFile /data/configdb/keyfile --bind_ip_all
