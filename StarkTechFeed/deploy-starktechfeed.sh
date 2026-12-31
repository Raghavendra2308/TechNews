#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

die() {
  printf 'ERROR: %s\n' "$*" >&2
  exit 1
}

warn() {
  printf 'WARN: %s\n' "$*" >&2
}

if [[ ! -f "$ROOT/.env" ]]; then
  die "StarkTechFeed/.env is required. Copy .env.example to .env, fill in the Firebase values, then retry."
fi

[[ "$(id -u)" -ne 0 ]] || die "Run this script as a normal user; it uses sudo only for system changes."

for tool in npm sudo rsync nginx curl ss; do
  command -v "$tool" >/dev/null 2>&1 || die "Required command '$tool' is not installed."
done

npm ci
npm run build
[[ -f "$ROOT/dist/index.html" ]] || die "Build did not create dist/index.html."

WEB_DIR="/var/www/starktechfeed"
WEB_MARKER="$WEB_DIR/.starktechfeed-managed"
SITE_AVAILABLE="/etc/nginx/sites-available/starktechfeed"
SITE_ENABLED="/etc/nginx/sites-enabled/starktechfeed"
SITE_MARKER="# Managed by deploy-starktechfeed.sh"

[[ "$WEB_DIR" != "/var/www/technews" ]] || die "Refusing to use the existing TechNews web directory."
[[ ! -L "$WEB_DIR" ]] || die "$WEB_DIR is a symlink; refusing to risk writing into another site's directory."
[[ -d /etc/nginx/sites-available ]] || die "Nginx sites-available directory is missing."
[[ -d /etc/nginx/sites-enabled ]] || die "Nginx sites-enabled directory is missing."
[[ ! -L "$SITE_AVAILABLE" ]] || die "$SITE_AVAILABLE is a symlink; refusing to replace it."

sudo -v

if sudo test -f "$WEB_MARKER"; then
  sudo grep -Fqx "$SITE_MARKER" "$WEB_MARKER" ||
    die "$WEB_MARKER has an unexpected value; refusing to replace the web directory."
elif sudo test -d "$WEB_DIR" &&
  [[ -n "$(sudo find "$WEB_DIR" -mindepth 1 -maxdepth 1 -print -quit)" ]]; then
  die "$WEB_DIR already contains files and is not managed by this script."
fi

if sudo test -e "$SITE_AVAILABLE"; then
  sudo grep -Fq "$SITE_MARKER" "$SITE_AVAILABLE" ||
    die "$SITE_AVAILABLE already exists and is not managed by this script."
fi

LINK_WAS_OURS=0
if [[ -L "$SITE_ENABLED" ]]; then
  EXPECTED_TARGET="$(readlink -m "$SITE_AVAILABLE")"
  CURRENT_TARGET="$(readlink -f "$SITE_ENABLED" || true)"
  [[ "$CURRENT_TARGET" == "$EXPECTED_TARGET" ]] ||
    die "$SITE_ENABLED points to another site; refusing to replace it."
  LINK_WAS_OURS=1
elif [[ -e "$SITE_ENABLED" ]]; then
  die "$SITE_ENABLED already exists and is not a symlink to this site."
fi

if ss -ltnH 2>/dev/null | awk '{print $4}' | grep -Eq '(^|[.:])8091$' &&
  [[ "$LINK_WAS_OURS" -ne 1 ]]; then
  die "Port 8091 is already in use. Choose another port or resolve the existing listener first."
fi

CONFIG_TMP="$(mktemp)"
BACKUP_TMP="$(mktemp)"
HAD_CONFIG=0
if sudo test -f "$SITE_AVAILABLE"; then
  sudo cp "$SITE_AVAILABLE" "$BACKUP_TMP"
  HAD_CONFIG=1
fi

cleanup() {
  rm -f "$CONFIG_TMP" "$BACKUP_TMP"
}
trap cleanup EXIT

cat >"$CONFIG_TMP" <<'NGINX'
# Managed by deploy-starktechfeed.sh
server {
    listen 8091 default_server;
    listen [::]:8091 default_server;
    server_name _;

    root /var/www/starktechfeed;
    index index.html;
    server_tokens off;

    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com https://*.web.app https://api.open-meteo.com https://nominatim.openstreetmap.org https://starktechfeed-worker.ragavendrra9.workers.dev; frame-src 'self' https://*.firebaseapp.com https://*.web.app; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "geolocation=(self)" always;

    location ~ /\. {
        deny all;
    }

    location /assets/ {
        try_files $uri =404;
        expires 1y;
    }

    location / {
        try_files $uri /index.html;
        expires -1;
    }
}
NGINX

sudo install -d -m 0755 "$WEB_DIR"
if ! sudo test -f "$WEB_MARKER"; then
  printf '%s\n' "$SITE_MARKER" | sudo tee "$WEB_MARKER" >/dev/null
fi
sudo rsync -a --delete --exclude='/.starktechfeed-managed' "$ROOT/dist/" "$WEB_DIR/"
sudo install -m 0644 "$CONFIG_TMP" "$SITE_AVAILABLE"

if [[ "$LINK_WAS_OURS" -ne 1 ]]; then
  sudo ln -s "$SITE_AVAILABLE" "$SITE_ENABLED"
fi

restore_site_config() {
  if [[ "$HAD_CONFIG" -eq 1 ]]; then
    sudo cp "$BACKUP_TMP" "$SITE_AVAILABLE"
  else
    sudo rm -f "$SITE_AVAILABLE"
  fi
  if [[ "$LINK_WAS_OURS" -ne 1 ]]; then
    sudo rm -f "$SITE_ENABLED"
  fi
}

if ! sudo nginx -t; then
  restore_site_config
  sudo nginx -t ||
    die "The new config was rejected and the restored config also fails validation; inspect Nginx configuration."
  die "Nginx rejected the new site config; the previous config was restored."
fi

if ! sudo systemctl reload nginx; then
  restore_site_config
  die "Nginx reload failed; the previous site config was restored."
fi

PAGE="$(curl -fsS --max-time 10 http://127.0.0.1:8091/)" ||
  die "The site did not answer on http://127.0.0.1:8091/."
[[ "$PAGE" == *'id="root"'* ]] ||
  die "Nginx answered, but the React root element was not found."

if command -v ufw >/dev/null 2>&1 && sudo ufw status 2>/dev/null | grep -q 'Status: active'; then
  warn "UFW is active. Allow TCP port 8091 if this site must be reachable externally."
fi

printf 'StarkTechFeed deployed on http://<server-ip>:8091\n'
printf 'Static files: %s\n' "$WEB_DIR"
printf 'Nginx site: %s\n' "$SITE_AVAILABLE"
