#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${MYSQL_CONFIG:?}" "${MYSQL_DATABASE:?}" "${BACKUP_DIR:?}"
file="$BACKUP_DIR/$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
mysqldump --defaults-extra-file="$MYSQL_CONFIG" --single-transaction --no-tablespaces --set-gtid-purged=OFF "$MYSQL_DATABASE" | gzip > "$file.partial"
gzip -t "$file.partial"
mv "$file.partial" "$file"
sha256sum "$file" > "$file.sha256"
