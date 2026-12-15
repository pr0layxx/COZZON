#!/usr/bin/env bash
set -euo pipefail
curl --fail --retry 8 --retry-all-errors --max-time 5 "$1/health/ready"
curl --fail --max-time 5 "$1/api/v1/products?limit=1"
