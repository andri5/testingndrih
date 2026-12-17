#!/bin/bash
# Single-card Telegram deploy notification (GitHub Actions).
# Changes = commits since the previous SUCCESSFUL production deploy (not the last GitHub Release).
#
# Usage:
#   MODE=success DEPLOY_TAG=main@<sha> ./scripts/notify/telegram-deploy-notify.sh success
#   MODE=failure DEPLOY_TAG=main@<sha> ./scripts/notify/telegram-deploy-notify.sh failure
#   MODE=smoke_failure DEPLOY_TAG=main@<sha> ./scripts/notify/telegram-deploy-notify.sh smoke_failure
#   DRY_RUN=1 ... -> print the card instead of sending it
#
# Env: DEPLOY_TAG, TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, GITHUB_TOKEN, GITHUB_REPOSITORY,
#      GITHUB_RUN_ID, GITHUB_ACTOR, GITHUB_SERVER_URL, PROD_SITE_URL, DEPLOY_WORKFLOW_FILE
set -euo pipefail

MODE="${1:-${MODE:-success}}"
TAG="${DEPLOY_TAG:-}"
REPO="${GITHUB_REPOSITORY:-}"
ACTOR="${GITHUB_ACTOR:-unknown}"
RUN_ID="${GITHUB_RUN_ID:-0}"
RUN_URL="${GITHUB_SERVER_URL:-https://github.com}/${REPO}/actions/runs/${RUN_ID}"
SITE_URL="${PROD_SITE_URL:-https://testsambilngopi.my.id}"
TOKEN="${TELEGRAM_BOT_TOKEN:-}"
CHAT_ID="${TELEGRAM_CHAT_ID:-}"
GH_TOKEN="${GITHUB_TOKEN:-}"
WORKFLOW_FILE="${DEPLOY_WORKFLOW_FILE:-deploy-production.yml}"
MAX_BULLETS=4
DRY_RUN="${DRY_RUN:-0}"

if [ "${DRY_RUN}" != "1" ] && { [ -z "${TOKEN}" ] || [ -z "${CHAT_ID}" ]; }; then
  echo "TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set — skipping notification"
  exit 0
fi

send_message() {
  local text="$1"
  if [ "${#text}" -gt 3500 ]; then
    text="${text:0:3480}"$'\n…'
  fi
  if [ "${DRY_RUN}" = "1" ]; then
    printf '%s\n' "${text}"
    return 0
  fi
  local payload
  payload=$(jq -n \
    --arg chat_id "${CHAT_ID}" \
    --arg text "${text}" \
    '{chat_id: $chat_id, text: $text, parse_mode: "HTML", disable_web_page_preview: true}')
  curl -fsS -X POST "https://api.telegram.org/bot${TOKEN}/sendMessage" \
    -H "Content-Type: application/json" \
    -d "${payload}"
  echo ""
  echo "Telegram notification sent (${MODE})."
}

html_escape() {
  sed 's/&/\&amp;/g; s/</\&lt;/g; s/>/\&gt;/g'
}

gh_api() {
  local path="$1"
  curl -fsSL \
    -H "Authorization: Bearer ${GH_TOKEN}" \
    -H "Accept: application/vnd.github+json" \
    -H "X-GitHub-Api-Version: 2022-11-28" \
    "https://api.github.com/repos/${REPO}${path}"
}

resolve_head_sha() {
  local tag="$1"
  if [[ "${tag}" == main@* ]]; then
    echo "${tag#main@}"
    return 0
  fi
  if [ "${tag}" = "main" ]; then
    gh_api "/commits/main" | jq -r '.sha // empty'
    return 0
  fi
  if [ -n "${tag}" ]; then
    gh_api "/git/ref/tags/${tag}" 2>/dev/null | jq -r '
      if .object.type == "tag" then .object.sha
      elif .object.type == "commit" then .object.sha
      else empty end
    ' || gh_api "/commits/${tag}" 2>/dev/null | jq -r '.sha // empty' || true
  fi
  return 0
}

# Head SHA of the last successful production deploy before this run.
previous_deploy_sha() {
  gh_api "/actions/workflows/${WORKFLOW_FILE}/runs?status=success&per_page=10" 2>/dev/null \
    | jq -r --arg cur "${RUN_ID}" \
        '[.workflow_runs[]? | select((.id | tostring) != $cur)][0].head_sha // empty' 2>/dev/null \
    || true
  return 0
}

# Conventional commit subject -> short Indonesian bullet (sed only)
summarize_subject() {
  local subject="$1"
  local kind rest
  kind=$(printf '%s' "${subject}" | sed -E 's/^([A-Za-z]+)(\([^)]*\))?(!)?:[[:space:]].*/\1/; t; s/.*//')
  kind=$(printf '%s' "${kind}" | tr '[:upper:]' '[:lower:]')
  if [ -n "${kind}" ] && [ "${kind}" != "${subject}" ]; then
    rest=$(printf '%s' "${subject}" | sed -E 's/^[A-Za-z]+(\([^)]*\))?(!)?:[[:space:]]+//')
  else
    kind=""
    rest="${subject}"
  fi
  # Drop trailing "with v1.x.x" from older commit subjects
  rest=$(printf '%s' "${rest}" | sed -E 's/[[:space:]]+with v?[0-9]+\.[0-9]+\.[0-9]+.*$//')
  case "${kind}" in
    feat) printf 'Fitur: %s' "${rest}" ;;
    fix) printf 'Perbaikan: %s' "${rest}" ;;
    docs) printf 'Docs: %s' "${rest}" ;;
    refactor) printf 'Refactor: %s' "${rest}" ;;
    perf) printf 'Performa: %s' "${rest}" ;;
    chore|ci|build|style|test) printf 'CR: %s' "${rest}" ;;
    *) printf '%s' "${subject}" ;;
  esac
}

# Product version at a git ref (appVersion.js, then package.json)
product_version_at_ref() {
  local ref="$1"
  [ -z "${ref}" ] && return 0
  local enc path b64 raw
  for path in "frontend/src/constants/appVersion.js" "package.json"; do
    enc=$(printf '%s' "${path}" | sed 's|/|%2F|g')
    b64=$(gh_api "/contents/${enc}?ref=${ref}" 2>/dev/null | jq -r '.content // empty' 2>/dev/null || true)
    [ -z "${b64}" ] || [ "${b64}" = "null" ] && continue
    raw=$(printf '%s' "${b64}" | tr -d '\n' | base64 -d 2>/dev/null || true)
    [ -z "${raw}" ] && continue
    if [[ "${path}" == *appVersion.js ]]; then
      printf '%s' "${raw}" | sed -nE "s/.*APP_VERSION[[:space:]]*=[[:space:]]*['\"]([^'\"]+)['\"].*/\1/p" | head -n1
      return 0
    fi
    printf '%s' "${raw}" | jq -r '.version // empty' 2>/dev/null || true
    return 0
  done
  return 0
}

# Bullets for this deploy only: commits since previous successful deploy, newest first.
build_changes() {
  local tag="$1"
  local head_sha base_sha compare_json subjects line summary count=0
  local ver_head ver_base=""

  head_sha=$(resolve_head_sha "${tag}")
  if [ -z "${head_sha}" ]; then
    return 0
  fi

  base_sha=$(previous_deploy_sha)

  if [ -n "${base_sha}" ] && [ "${base_sha}" != "${head_sha}" ]; then
    compare_json=$(gh_api "/compare/${base_sha}...${head_sha}" 2>/dev/null || true)
    subjects=$(printf '%s' "${compare_json}" | jq -r \
      '[.commits[]? | .commit.message | split("\n")[0]] | reverse | .[]' 2>/dev/null || true)
  elif [ -n "${base_sha}" ]; then
    subjects=""
  else
    # No previous successful deploy known: show the last few commits on head
    subjects=$(gh_api "/commits?sha=${head_sha}&per_page=${MAX_BULLETS}" 2>/dev/null \
      | jq -r '[.[]?.commit.message | split("\n")[0]] | .[]' 2>/dev/null || true)
  fi

  while IFS= read -r line; do
    [ -z "${line}" ] && continue
    case "${line}" in
      Merge*) continue ;;
    esac
    summary=$(summarize_subject "${line}")
    printf '• %s\n' "$(printf '%s' "${summary}" | html_escape)"
    count=$((count + 1))
    if [ "${count}" -ge "${MAX_BULLETS}" ]; then
      break
    fi
  done <<< "${subjects}"

  if [ "${count}" -eq 0 ]; then
    printf '• Deploy ulang, tanpa commit baru\n'
  fi

  # Version line only when the product version changed vs previous deploy
  ver_head=$(product_version_at_ref "${head_sha}")
  if [ -n "${base_sha}" ] && [ "${base_sha}" != "${head_sha}" ]; then
    ver_base=$(product_version_at_ref "${base_sha}")
  fi
  if [ -n "${ver_head}" ] && [ -n "${ver_base}" ] && [ "${ver_base}" != "${ver_head}" ]; then
    printf '• Versi produk: <b>%s → %s</b>\n' \
      "$(printf '%s' "${ver_base}" | html_escape)" \
      "$(printf '%s' "${ver_head}" | html_escape)"
  fi
  return 0
}

short_ref_label() {
  local tag="$1"
  if [[ "${tag}" == main@* ]]; then
    printf 'main@%s' "$(printf '%s' "${tag#main@}" | cut -c1-7)"
  else
    printf '%s' "${tag:-main}"
  fi
}

REF_LABEL=$(short_ref_label "${TAG}")
DEPLOYED_AT=$(date -u '+%d %b %Y %H:%M UTC')

if [ "${MODE}" = "success" ]; then
  CHANGES=$(build_changes "${TAG}" || true)
  if [ -z "${CHANGES}" ]; then
    CHANGES="• Deploy production (detail di log)"
  fi

  read -r -d '' MESSAGE <<EOF || true
✅ <b>Deploy production sukses</b>
🌐 <a href="${SITE_URL}">testsambilngopi.my.id</a> · 🏷 <code>${REF_LABEL}</code>
👤 ${ACTOR} · 🕐 ${DEPLOYED_AT}

${CHANGES}
🔗 <a href="${RUN_URL}">Log deploy</a>
EOF

  send_message "${MESSAGE}"

elif [ "${MODE}" = "failure" ]; then
  read -r -d '' MESSAGE <<EOF || true
❌ <b>Deploy production gagal</b>
🏷 <code>${REF_LABEL}</code> · 👤 ${ACTOR}
🔗 <a href="${RUN_URL}">Buka log</a>
EOF

  send_message "${MESSAGE}"
elif [ "${MODE}" = "smoke_failure" ]; then
  read -r -d '' MESSAGE <<EOF || true
⚠️ <b>Production smoke test gagal</b>
🌐 <a href="${SITE_URL}">testsambilngopi.my.id</a> · 🏷 <code>${REF_LABEL}</code> · 👤 ${ACTOR}
Deploy selesai, tapi smoke test (health / login page) gagal — cek production sekarang.
🔗 <a href="${RUN_URL}">Buka log smoke test</a>
EOF

  send_message "${MESSAGE}"
else
  echo "Unknown MODE: ${MODE} (use success, failure, or smoke_failure)"
  exit 1
fi
