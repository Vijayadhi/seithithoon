#!/bin/sh
set -eu

: "${SCAN_SHARED_SECRET:?SCAN_SHARED_SECRET is required}"
export CLAMAV_NO_CLAMD=false
export CLAMAV_NO_FRESHCLAMD=false
export CLAMAV_NO_MILTERD=true
export CLAMD_STARTUP_TIMEOUT="${CLAMD_STARTUP_TIMEOUT:-300}"
export FRESHCLAM_CHECKS="${FRESHCLAM_CHECKS:-6}"

/init &

attempt=0
until clamdcheck.sh >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 60 ]; then
    echo "ClamAV did not become ready." >&2
    exit 1
  fi
  sleep 5
done

exec node /scanner/scanner.mjs
