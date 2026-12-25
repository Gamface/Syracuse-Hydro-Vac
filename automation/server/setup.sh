#!/usr/bin/env bash
# First-time setup. Safe to run again: it keeps existing passwords, data and workflows.
set -euo pipefail
cd "$(dirname "$0")"
umask 077

[ -f .env ] || { echo "Copy .env.example to .env and fill it in first."; exit 1; }
chmod 600 .env

get() { sed -n "s/^$1=//p" .env | tail -1; }
for key in N8N_DOMAIN NTFY_DOMAIN FALLBACK_OPERATOR_EMAIL SMTP_FROM_EMAIL; do
  [ -n "$(get "$key")" ] || { echo "$key is blank in .env"; exit 1; }
done

# Fill in a generated value only if it is blank
generate() {
  [ -n "$(get "$1")" ] && return
  sed -i "/^$1=/d" .env
  echo "$1=$2" >> .env
}
generate SURREAL_PASS "$(openssl rand -hex 24)"
generate NTFY_OWNER_TOPIC "owner-$(openssl rand -hex 8)"
generate NTFY_OWNER_PASSWORD "$(openssl rand -hex 10)"

echo "Starting services..."
docker compose up -d --wait

echo "Applying the database schema..."
docker compose exec -T -e SURREAL_PASS="$(get SURREAL_PASS)" n8n node /apply-schema.mjs

if docker compose exec -T n8n test -f /home/node/.n8n/.hydrovac-imported; then
  echo "Workflows were already imported, so they are left as they are."
else
  echo "Creating ntfy users..."
  ntfy() { docker compose exec -T "$@"; }
  ntfy -e NTFY_PASSWORD="$(get NTFY_OWNER_PASSWORD)" ntfy ntfy user add --ignore-exists owner
  ntfy ntfy ntfy access owner "$(get NTFY_OWNER_TOPIC)" read-only
  ntfy -e NTFY_PASSWORD="$(openssl rand -hex 24)" ntfy ntfy user add --ignore-exists n8n
  ntfy ntfy ntfy access n8n '*' write-only
  token=$(ntfy ntfy ntfy token add n8n 2>&1 | grep -oE 'tk_[a-z0-9]+' | head -1)
  [ -n "$token" ] || { echo "Could not create the ntfy token"; exit 1; }

  echo "Importing workflows..."
  docker compose exec -T -e SURREAL_PASS="$(get SURREAL_PASS)" -e NTFY_TOKEN="$token" n8n sh -ec '
    out=$(mktemp -d); trap "rm -rf $out" EXIT
    node /prepare-import.mjs /workflows "$out"
    n8n import:credentials --input="$out/credentials.json"
    n8n import:workflow --separate --input="$out/workflows"
    touch /home/node/.n8n/.hydrovac-imported'
fi

echo
echo "Setup finished. Continue with step 4 in README.md."
echo "Your ntfy login is in .env: user \"owner\", with NTFY_OWNER_PASSWORD and NTFY_OWNER_TOPIC."
