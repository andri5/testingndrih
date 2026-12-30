#!/usr/bin/env bash
# Ensure the shared VPS Caddy reverse proxy still serves the production domain.
#
# The Caddyfile on the VPS (/etc/caddy/Caddyfile inside dompettenang-caddy-1) is
# shared with the dompet-tenang project. When that project re-deploys it rewrites
# the file from its own template and silently drops our `testsambilngopi.my.id`
# block. Caddy then manages no certificate for our domain, so the TLS handshake
# fails ("tlsv1 alert internal error") and the public health check in
# deploy-production.sh cannot pass.
#
# Idempotent and never fails the deploy:
#   1. skip when the Caddy container is not running or nginx is the proxy
#   2. skip when the Caddyfile already mentions the domain
#   3. verify the upstream is reachable from inside the Caddy container
#   4. back up -> append our site block -> `caddy validate` -> restore on error
#      (the Caddyfile is bind-mounted read-only into the container, so the append
#      happens on the host side of the mount, using sudo -n when needed)
#   5. reload Caddy
#
# Manual run on the VPS: bash scripts/deploy/ensure-caddy-site.sh
#
# Env: PROD_DOMAIN          default testsambilngopi.my.id
#      CADDY_CONTAINER      default dompettenang-caddy-1
#      CADDYFILE            default /etc/caddy/Caddyfile (path inside the container)
#      CADDY_UPSTREAM       default 172.17.0.1:3000 (published app port on the host)
#      APP_CONTAINER_NAME   default testingndrih-app
#      APP_PORT             default 3000
#      CADDY_HOSTFILE       override the host path of the Caddyfile (auto-detected from the mount)
set -uo pipefail

PROD_DOMAIN="${PROD_DOMAIN:-testsambilngopi.my.id}"
CADDY_CONTAINER="${CADDY_CONTAINER:-dompettenang-caddy-1}"
CADDYFILE="${CADDYFILE:-/etc/caddy/Caddyfile}"
CADDY_UPSTREAM="${CADDY_UPSTREAM:-172.17.0.1:3000}"
APP_CONTAINER_NAME="${APP_CONTAINER_NAME:-testingndrih-app}"
APP_PORT="${APP_PORT:-3000}"

if ! docker ps --format '{{.Names}}' 2>/dev/null | grep -qx "${CADDY_CONTAINER}"; then
  echo "Caddy: container ${CADDY_CONTAINER} not running — skip site check"
  exit 0
fi

if ! docker exec "${CADDY_CONTAINER}" test -f "${CADDYFILE}" 2>/dev/null; then
  echo "Caddy: ${CADDYFILE} not found in ${CADDY_CONTAINER} — skip site check"
  exit 0
fi

# Can the Caddy container reach the app? busybox wget (caddy:alpine), curl fallback.
caddy_reachable() {
  docker exec "${CADDY_CONTAINER}" sh -c \
    "wget -q -T 5 -O /dev/null 'http://$1/health' 2>/dev/null || curl -fsS -m 5 -o /dev/null 'http://$1/health' 2>/dev/null" \
    >/dev/null 2>&1
}

if docker exec "${CADDY_CONTAINER}" grep -qF "${PROD_DOMAIN}" "${CADDYFILE}" 2>/dev/null; then
  echo "Caddy: ${CADDYFILE} already has a site block for ${PROD_DOMAIN}"
else
  UPSTREAM="${CADDY_UPSTREAM}"
  if ! caddy_reachable "${UPSTREAM}"; then
    APP_IP="$(docker inspect "${APP_CONTAINER_NAME}" \
      -f '{{range .NetworkSettings.Networks}}{{println .IPAddress}}{{end}}' 2>/dev/null \
      | grep -m1 -E '^[0-9]' || true)"
    if [ -n "${APP_IP}" ] && caddy_reachable "${APP_IP}:${APP_PORT}"; then
      UPSTREAM="${APP_IP}:${APP_PORT}"
      echo "Caddy: ${CADDY_UPSTREAM} unreachable, using container IP ${UPSTREAM} (re-checked on every deploy)"
    else
      echo "WARN: app not reachable from ${CADDY_CONTAINER} (${CADDY_UPSTREAM}) — skip Caddy site patch"
      echo "Hint: docker exec ${CADDY_CONTAINER} wget -qO- http://${CADDY_UPSTREAM}/health"
      exit 0
    fi
  fi

  # The Caddyfile is bind-mounted read-only inside the container, so patch the host
  # side of the mount (append/overwrite in place keeps the bind mount valid).
  HOST_FILE="${CADDY_HOSTFILE:-}"
  if [ -z "${HOST_FILE}" ]; then
    HOST_FILE="$(docker inspect "${CADDY_CONTAINER}" \
      -f '{{range .Mounts}}{{.Type}}|{{.Source}}|{{.Destination}}{{println}}{{end}}' 2>/dev/null \
      | awk -F'|' -v f="${CADDYFILE}" '
          $3 == f { print $2; exit }
          length($3) > 1 && index(f, $3) == 1 { print $2 "/" substr(f, length($3) + 2); exit }')"
  fi
  if [ -z "${HOST_FILE}" ] || [ ! -f "${HOST_FILE}" ]; then
    echo "WARN: could not resolve the host Caddyfile for ${CADDYFILE} — skip Caddy site patch"
    echo "Hint: docker inspect ${CADDY_CONTAINER} -f '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{println}}{{end}}'"
    exit 0
  fi

  if [ -w "${HOST_FILE}" ]; then
    SUDO=""
  elif sudo -n true 2>/dev/null; then
    SUDO="sudo -n"
  else
    echo "WARN: no write access to ${HOST_FILE} (passwordless sudo unavailable) — skip Caddy site patch"
    echo "Patch manually: sudo tee -a ${HOST_FILE}  (site block for ${PROD_DOMAIN} -> ${UPSTREAM})"
    exit 0
  fi

  BACKUP="/tmp/caddy-Caddyfile.$(date +%Y%m%d%H%M%S).bak"
  if ! ${SUDO} cp "${HOST_FILE}" "${BACKUP}"; then
    echo "WARN: could not back up ${HOST_FILE} — skip Caddy site patch"
    exit 0
  fi
  echo "Caddy: ${PROD_DOMAIN} missing from ${CADDYFILE} — adding site block (host ${HOST_FILE}, backup ${BACKUP})"

  if ! ${SUDO} tee -a "${HOST_FILE}" >/dev/null <<EOF
# --- ${PROD_DOMAIN} (managed by testingndrih: scripts/deploy/ensure-caddy-site.sh) ---
${PROD_DOMAIN} {
	encode gzip zstd

	header {
		Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
		X-Content-Type-Options nosniff
		Referrer-Policy strict-origin-when-cross-origin
	}

	reverse_proxy ${UPSTREAM} {
		flush_interval -1
	}
}
EOF
  then
    echo "WARN: could not append to ${HOST_FILE} — skip Caddy site patch"
    exit 0
  fi

  if ! docker exec "${CADDY_CONTAINER}" caddy validate --adapter caddyfile --config "${CADDYFILE}" 2>&1 | tail -5; then
    echo "WARN: caddy validate failed — restoring ${BACKUP}"
    ${SUDO} cp "${BACKUP}" "${HOST_FILE}" >/dev/null 2>&1 || true
    exit 0
  fi
  echo "Caddy: site block for ${PROD_DOMAIN} added (upstream ${UPSTREAM})"
fi

if docker exec "${CADDY_CONTAINER}" caddy reload --config "${CADDYFILE}" --adapter caddyfile >/dev/null 2>&1; then
  echo "Caddy: config reloaded"
else
  echo "WARN: Caddy reload failed (continuing)"
fi
exit 0
