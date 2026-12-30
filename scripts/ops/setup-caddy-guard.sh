#!/bin/bash
# Install a systemd timer on the VPS that keeps the shared Caddyfile serving
# testsambilngopi.my.id (run once as root on the VPS).
#
# Why a VPS timer: the shared Caddyfile (/opt/dompettenang/deploy/Caddyfile) is owned by the
# dompet-tenang project and their deploy rewrites it from their template, dropping our site
# block -> Caddy holds no certificate for our domain -> TLS handshake fails ("tlsv1 alert
# internal error") while HTTP :80 still answers 308. The GitHub "Caddy Guard" workflow runs
# on the same runner but GitHub's scheduler delays short crons by hours, so the timer here is
# the reliable guard; the workflow stays as a backup + Telegram alert.
#
# Usage (on the VPS):
#   sudo bash scripts/ops/setup-caddy-guard.sh            # install + start
#   sudo bash scripts/ops/setup-caddy-guard.sh --uninstall
#
# Env: CADDY_GUARD_INTERVAL  seconds between runs (default 300)
#      CADDY_GUARD_DIR       repo checkout that holds scripts/deploy/ensure-caddy-site.sh
#      CADDY_GUARD_UNIT_DIR  unit directory (default /etc/systemd/system; also skips the root check)
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="${CADDY_GUARD_DIR:-$(cd "${SCRIPT_DIR}/../.." && pwd)}"
ENSURE_SCRIPT="${REPO_DIR}/scripts/deploy/ensure-caddy-site.sh"
INTERVAL_SEC="${CADDY_GUARD_INTERVAL:-300}"
UNIT_DIR="${CADDY_GUARD_UNIT_DIR:-/etc/systemd/system}"
SERVICE_FILE="${UNIT_DIR}/caddy-guard.service"
TIMER_FILE="${UNIT_DIR}/caddy-guard.timer"

if [ "$(id -u)" -ne 0 ] && [ -z "${CADDY_GUARD_UNIT_DIR:-}" ]; then
  echo "Run as root: sudo bash scripts/ops/setup-caddy-guard.sh"
  exit 1
fi

mkdir -p "${UNIT_DIR}"

if [ "${1:-}" = "--uninstall" ]; then
  systemctl disable --now caddy-guard.timer 2>/dev/null || true
  rm -f "${TIMER_FILE}" "${SERVICE_FILE}"
  systemctl daemon-reload
  echo "caddy-guard timer removed."
  exit 0
fi

if ! command -v systemctl >/dev/null 2>&1; then
  echo "systemctl not found — this VPS has no systemd. Add a cron entry instead:"
  echo "  */5 * * * * root bash ${ENSURE_SCRIPT} >> /var/log/caddy-guard.log 2>&1"
  exit 1
fi

if [ ! -f "${ENSURE_SCRIPT}" ]; then
  echo "Missing ${ENSURE_SCRIPT} — run this from the repo checkout on the VPS."
  exit 1
fi

echo "Guard script: ${ENSURE_SCRIPT} (interval ${INTERVAL_SEC}s)"

cat > "${SERVICE_FILE}" <<EOF
[Unit]
Description=Ensure the shared Caddyfile has a site block for testsambilngopi.my.id
After=docker.service
Wants=docker.service

[Service]
Type=oneshot
WorkingDirectory=${REPO_DIR}
ExecStart=/usr/bin/env bash ${ENSURE_SCRIPT}
TimeoutStartSec=120
EOF

cat > "${TIMER_FILE}" <<EOF
[Unit]
Description=Re-apply the testsambilngopi.my.id Caddy site block every ${INTERVAL_SEC}s

[Timer]
OnBootSec=2min
OnUnitActiveSec=${INTERVAL_SEC}s
AccuracySec=30s
Unit=caddy-guard.service

[Install]
WantedBy=timers.target
EOF

systemctl daemon-reload
systemctl enable --now caddy-guard.timer

echo ""
echo "Running the guard once now (expect: 'already has a site block' or 'adding site block'):"
systemctl start caddy-guard.service
journalctl -u caddy-guard.service -n 20 --no-pager -o cat || true

echo ""
echo "Installed. Verify:"
echo "  systemctl list-timers caddy-guard.timer"
echo "  journalctl -u caddy-guard.service -n 50 --no-pager"
