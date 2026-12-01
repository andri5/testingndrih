#!/bin/bash
# Short Telegram deploy notifications (GitHub Actions).
# Usage:
#   MODE=success TAG=v1.6.0 ./scripts/notify/telegram-deploy-notify.sh
#   MODE=failure TAG=v1.6.0 ./scripts/notify/telegram-deploy-notify.sh
#
# Env: DEPLOY_TAG, RELEASE_NOTES_TAG, TELEGRAM_*, GITHUB_*, PROD_SITE_URL
set -euo pipefail

MODE="${1:-${MODE:-success}}"
TAG="${DEPLOY_TAG:-}"
REPO="${GITHUB_REPOSITORY:-}"
ACTOR="${GITHUB_ACTOR:-unknown}"
RUN_URL="${GITHUB_SERVER_URL:-https://github.com}/${REPO}/actions/runs/${GITHUB_RUN_ID:-0}"
SITE_URL="${PROD_SITE_URL:-https://testsambilngopi.my.id}"
TOKEN="${TELEGRAM_BOT_TOKEN:-}"
CHAT_ID="${TELEGRAM_CHAT_ID:-}"
GH_TOKEN="${GITHUB_TOKEN:-}"
NOTES_TAG_HINT="${RELEASE_NOTES_TAG:-}"

if [ -z "${TOKEN}" ] || [ -z "${CHAT_ID}" ]; then
  echo "TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not set — skipping notification"
  exit 0
fi

send_message() {
  local text="$1"
  if [ "${#text}" -gt 3500 ]; then
    text="${text:0:3480}"$'\n…'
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
    return
  fi
  if [ "${tag}" = "main" ]; then
    gh_api "/commits/main" | jq -r '.sha // empty'
    return
  fi
  if [ -n "${tag}" ]; then
    gh_api "/git/ref/tags/${tag}" 2>/dev/null | jq -r '
      if .object.type == "tag" then .object.sha
      elif .object.type == "commit" then .object.sha
      else empty end
    ' || gh_api "/commits/${tag}" 2>/dev/null | jq -r '.sha // empty' || true
  fi
}

latest_release_tag() {
  gh_api "/releases/latest" 2>/dev/null | jq -r '.tag_name // empty' || true
}

# Conventional commit subject → short Indonesian bullet (sed — no bash [[ =~ ]])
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

# Read product version from appVersion.js or package.json at a git ref (via API file contents)
product_version_at_ref() {
  local ref="$1"
  [ -z "${ref}" ] && return
  local enc path b64 raw
  for path in "frontend/src/constants/appVersion.js" "package.json"; do
    enc=$(printf '%s' "${path}" | sed 's|/|%2F|g')
    b64=$(gh_api "/contents/${enc}?ref=${ref}" 2>/dev/null | jq -r '.content // empty' || true)
    [ -z "${b64}" ] || [ "${b64}" = "null" ] && continue
    raw=$(printf '%s' "${b64}" | tr -d '\n' | base64 -d 2>/dev/null || true)
    [ -z "${raw}" ] && continue
    if [[ "${path}" == *appVersion.js ]]; then
      printf '%s' "${raw}" | sed -nE "s/.*APP_VERSION[[:space:]]*=[[:space:]]*['\"]([^'\"]+)['\"].*/\1/p" | head -n1
      return
    fi
    printf '%s' "${raw}" | jq -r '.version // empty' 2>/dev/null || true
    return
  done
}

# Compact change list: max 5 bullets from commits since base → head
build_short_changes() {
  local tag="$1"
  local head_sha notes_tag compare_json subjects
  head_sha=$(resolve_head_sha "${tag}")
  [ -z "${head_sha}" ] && return

  if [ -n "${NOTES_TAG_HINT}" ]; then
    notes_tag="${NOTES_TAG_HINT}"
  elif [[ "${tag}" == v* ]]; then
    notes_tag="${tag}"
  else
    notes_tag=$(latest_release_tag)
  fi

  if [ -n "${notes_tag}" ] && [ "${notes_tag}" != "${head_sha}" ] && [ "${notes_tag}" != "${tag}" ]; then
    compare_json=$(gh_api "/compare/${notes_tag}...${head_sha}" 2>/dev/null || true)
  fi

  if [ -z "${compare_json}" ]; then
    # Fallback: last few commits on head
    compare_json=$(gh_api "/commits?sha=${head_sha}&per_page=5" 2>/dev/null | jq '{commits: .}' || true)
  fi

  subjects=$(echo "${compare_json}" | jq -r '
    [.commits[]? | .commit.message | split("\n")[0]] | .[:8][]
  ' 2>/dev/null || true)

  if [ -z "${subjects}" ]; then
    local one
    one=$(gh_api "/commits/${head_sha}" | jq -r '.commit.message | split("\n")[0]')
    subjects="${one}"
  fi

  local line summary count=0
  while IFS= read -r line; do
    [ -z "${line}" ] && continue
    # Skip pure chore/ci noise unless nothing else yet
    summary=$(summarize_subject "${line}")
    printf '• %s\n' "$(printf '%s' "${summary}" | html_escape)"
    count=$((count + 1))
    [ "${count}" -ge 5 ] && break
  done <<< "${subjects}"

  # Product version bump (feature release) when detectable
  local ver_head ver_base
  ver_head=$(product_version_at_ref "${head_sha}")
  if [ -n "${notes_tag}" ]; then
    ver_base=$(product_version_at_ref "${notes_tag}")
  fi
  if [ -n "${ver_head}" ]; then
    if [ -n "${ver_base}" ] && [ "${ver_base}" != "${ver_head}" ]; then
      printf '• Versi produk: <b>%s → %s</b> (fitur)\n' \
        "$(printf '%s' "${ver_base}" | html_escape)" \
        "$(printf '%s' "${ver_head}" | html_escape)"
    elif [[ "${tag}" == v* ]]; then
      printf '• Versi produk: <b>%s</b>\n' "$(printf '%s' "${ver_head}" | html_escape)"
    fi
  fi
}

short_ref_label() {
  local tag="$1"
  if [[ "${tag}" == main@* ]]; then
    printf 'main@%s' "$(printf '%s' "${tag#main@}" | cut -c1-7)"
  else
    printf '%s' "${tag:-main}"
  fi
}

if [ "${MODE}" = "success" ]; then
  CHANGES=$(build_short_changes "${TAG}")
  if [ -z "${CHANGES}" ]; then
    CHANGES="• Deploy production (detail di log)"
  fi
  REF_LABEL=$(short_ref_label "${TAG}")
  DEPLOYED_AT=$(date -u '+%d %b %Y %H:%M UTC')

  read -r -d '' MESSAGE <<EOF || true
✅ <b>Deploy production sukses</b>

🌐 <a href="${SITE_URL}">testsambilngopi.my.id</a>
🏷 <code>${REF_LABEL}</code>
👤 ${ACTOR} · 🕐 ${DEPLOYED_AT}

<b>Perubahan</b>
${CHANGES}
🔗 <a href="${RUN_URL}">Log deploy</a>
EOF

  send_message "${MESSAGE}"

elif [ "${MODE}" = "failure" ]; then
  REF_LABEL=$(short_ref_label "${TAG}")
  read -r -d '' MESSAGE <<EOF || true
❌ <b>Deploy production gagal</b>

🏷 <code>${REF_LABEL}</code>
👤 ${ACTOR}
🔗 <a href="${RUN_URL}">Buka log</a>
EOF

  send_message "${MESSAGE}"
else
  echo "Unknown MODE: ${MODE} (use success or failure)"
  exit 1
fi
