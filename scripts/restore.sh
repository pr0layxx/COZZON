#!/usr/bin/env bash
set -euo pipefail
: "${RESTORE_CONFIG:?}" "${RESTORE_DB:?}"
[[ "$RESTORE_DB" =~ ^restore_[a-z0-9_]+$ ]]
sha256sum -c "$1.sha256"
mysql --defaults-extra-file="$RESTORE_CONFIG" -e "CREATE DATABASE $RESTORE_DB"
gzip -dc "$1" | mysql --defaults-extra-file="$RESTORE_CONFIG" "$RESTORE_DB"
