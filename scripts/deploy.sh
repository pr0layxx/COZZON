#!/usr/bin/env bash
set -euo pipefail
[[ "$DEPLOY_HOOK" == https://* && "$BASE_URL" == https://* ]]
curl -fsS --max-time 600 -X POST --data-urlencode "commit=$GITHUB_SHA" "$DEPLOY_HOOK" >/dev/null
bash scripts/smoke.sh "$BASE_URL"
