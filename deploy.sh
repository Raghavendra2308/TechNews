#!/usr/bin/env bash
# Publish TechNews (TechFeed TV dashboard) on an Ubuntu server, next to other apps such as PayMe, without touching them.
#
#   nginx serves the built web app (client1, static files) on its OWN port and forwards  /api/*  to the API (server),
#   which runs as a systemd service on 127.0.0.1. PostgreSQL holds its own database. Nothing of PayMe is changed:
#   not its nginx site, its service, its database, its folders or its .env.
#
#   ./deploy.sh --first-time     one-time setup + full deploy (database, folders, service, nginx site)
#   ./deploy.sh                  update: backup -> install -> build -> migrate -> publish web -> restart API
#   ./deploy.sh --with-tests     update, and run the server tests first
#   ./deploy.sh --skip-migrate   do not touch the database
#   ./deploy.sh --no-backup      do not take the pre-migration database backup
#   ./deploy.sh --no-pull        do not run "git pull" first (by default it fetches the latest code)
#
# Run as your normal user (not root, not "sudo ./deploy.sh") from a clone of TechNews in its own folder, for
# example /opt/technews/app. The script uses sudo only where it must; it will ask for your password.
#
# Settings (neither file is committed):
#   server/.env   (required: the app itself)
#       PORT=3100                                 the API's local port; must be free and NOT 3000 (PayMe uses 3000)
#       DATABASE_URL=postgresql://techfeed:PASSWORD@localhost:5432/techfeed?schema=public
#                                                 its OWN database and user; --first-time creates them if the host is localhost
#   .env          (optional, in the TechNews folder; every value has a default)
#       DEPLOY_HTTP_PORT=8080                     the site's port (80 is taken by PayMe; port 80 needs DEPLOY_HOST_NAME)
#       DEPLOY_HOST_NAME=                         optional host name for the site (default: answers on any name at its port)
#       DEPLOY_SERVICE_NAME=technews-api          systemd service name
#       DEPLOY_WEB_DIR=/var/www/technews          built web files
#       DEPLOY_LOG_DIR=/var/log/technews          api.log and api-error.log
#       BACKUP_DIR=/var/backups/technews          database backups taken before migrating
#   client1/.env  (optional) VITE_* values baked into the web bundle; keep VITE_API_BASE_URL=/api (the default).
#
# Needs: Node.js >= 20 with npm, git, nginx, PostgreSQL (server and psql), curl, rsync. If one is missing the script says
# which apt package to install. It never installs or upgrades anything on its own.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
ROOT="$(pwd)"
SERVER_DIR="$ROOT/server"; CLIENT_DIR="$ROOT/client1"

FIRST=0; MIGRATE=1; BACKUP=1; TESTS=0; PULL=1
ORIGINAL_ARGS=("$@")
while [ $# -gt 0 ]; do
  case "$1" in
    --first-time) FIRST=1 ;;
    --no-pull) PULL=0 ;;
    --skip-migrate) MIGRATE=0 ;;
    --no-backup) BACKUP=0 ;;
    --with-tests) TESTS=1 ;;
    -h|--help) sed -n 2,12p "$0"; exit 0 ;;
    *) echo "Unknown option: $1 (see --help)"; exit 2 ;;
  esac
  shift
done

step() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()   { printf '    \033[32mok\033[0m  %s\n' "$*"; }
warn() { printf '    \033[33mwarn\033[0m %s\n' "$*"; }
die()  { printf '\n\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

# ------------------------------------------------------------------ latest code
# Pull first, then start this script again, because the pull may have replaced it.
if [ "$PULL" -eq 1 ] && [ -z "${TECHNEWS_PULLED:-}" ]; then
  step "Getting the latest code (git pull)"
  command -v git >/dev/null || die "git is not installed (use --no-pull to skip this step)."
  git pull --ff-only || die "git pull failed. Fix it (local edits to tracked files? a private repository needs a token or deploy key), or run with --no-pull."
  TECHNEWS_PULLED=1 exec bash "$0" "${ORIGINAL_ARGS[@]}"
fi

# ------------------------------------------------------------------ tools and rights
step "Checking the server"
[ "$(uname -s)" = "Linux" ] || die "This script is for an Ubuntu/Linux server."
[ "$(id -u)" -ne 0 ] || die "Run this as your normal user, not root. It uses sudo where needed."
APP_USER="$(id -un)"
command -v sudo >/dev/null || die "sudo is not installed."
sudo -v || die "This user cannot use sudo."
command -v node >/dev/null || die "Node.js is not installed (need >= 20)."
[ "$(node -p "process.versions.node.split('.')[0]")" -ge 20 ] || die "Node $(node -v) is too old; need >= 20."
MISSING_TOOLS=()
for t in npm curl rsync nginx psql pg_dump; do command -v "$t" >/dev/null || MISSING_TOOLS+=("$t"); done
[ ${#MISSING_TOOLS[@]} -eq 0 ] || die "Missing: ${MISSING_TOOLS[*]}. Install with: sudo apt-get install -y curl rsync nginx postgresql postgresql-client (npm comes with Node.js)."
[ -d "$SERVER_DIR" ] && [ -d "$CLIENT_DIR" ] || die "Run this script from the TechNews folder (it needs the server/ and client1/ folders next to it)."
NODE_BIN="$(command -v node)"
case "$NODE_BIN" in /home/*|/root/*) warn "node is at $NODE_BIN (inside a home folder). The service runs it from there, which breaks if that folder is not readable at boot. Prefer /usr/bin/node." ;; esac
ok "node $(node -v), npm $(npm -v), running as '$APP_USER'"
PAYME_UNIT_PRESENT=0
if systemctl list-unit-files payme-api.service >/dev/null 2>&1 && systemctl list-unit-files payme-api.service | grep -q payme-api; then
  PAYME_UNIT_PRESENT=1
  systemctl is-active --quiet payme-api && ok "PayMe's service payme-api is running (it is only watched, never changed)" || warn "PayMe's service payme-api is not active right now (not caused by this script)."
fi

# ------------------------------------------------------------------ settings
step "Reading the settings"
[ -f server/.env ] || die "server/.env not found. Create it from server/.env.example (PORT and DATABASE_URL)."
# read_env FILE KEY  ->  the value of KEY in FILE (empty if absent or no file); quotes around the value are removed
read_env() {
  [ -f "$1" ] || return 0
  node -e '
    const fs=require("fs"); const v={};
    for (const line of fs.readFileSync(process.argv[1],"utf8").split(/\r?\n/)) { const m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); if(m&&!line.trim().startsWith("#")) v[m[1]]=m[2].replace(/^"(.*)"$/,"$1").replace(/^'\''(.*)'\''$/,"$1"); }
    process.stdout.write(v[process.argv[2]]??"");
  ' "$1" "$2"
}
denv() { read_env "$ROOT/.env" "$1"; }
senv() { read_env "$SERVER_DIR/.env" "$1"; }
API_PORT=$(senv PORT); DB_URL=$(senv DATABASE_URL)
[ -n "$API_PORT" ] && [ -n "$DB_URL" ] || die "server/.env needs PORT and DATABASE_URL."
HTTP_PORT=$(denv DEPLOY_HTTP_PORT); HTTP_PORT=${HTTP_PORT:-8080}
HOST_NAME=$(denv DEPLOY_HOST_NAME)
SERVICE=$(denv DEPLOY_SERVICE_NAME); SERVICE=${SERVICE:-technews-api}
WEB_DIR=$(denv DEPLOY_WEB_DIR); WEB_DIR=${WEB_DIR:-/var/www/technews}
LOG_DIR=$(denv DEPLOY_LOG_DIR); LOG_DIR=${LOG_DIR:-/var/log/technews}
BK_DIR=$(denv BACKUP_DIR); BK_DIR=${BK_DIR:-/var/backups/technews}
SITE_NAME="technews"                                   # nginx site file name
NGINX_AVAILABLE="/etc/nginx/sites-available/$SITE_NAME"; NGINX_ENABLED="/etc/nginx/sites-enabled/$SITE_NAME"
HEADERS_SNIPPET="/etc/nginx/snippets/technews-headers.conf"
UNIT_FILE="/etc/systemd/system/$SERVICE.service"
MARK="managed by TechNews deploy.sh"
# libpq tools do not know Prisma's "?schema=public" part
DB_URL_PLAIN="${DB_URL%%\?*}"
ok "site on port $HTTP_PORT${HOST_NAME:+ (host $HOST_NAME)} -> $WEB_DIR ; service '$SERVICE' on 127.0.0.1:$API_PORT"

# ------------------------------------------------------------------ validations (nothing is changed until all of these pass)
step "Validating the settings"
PROBLEMS=()
bad() { PROBLEMS+=("$*"); }
is_port() { case "$1" in ''|*[!0-9]*) return 1 ;; esac; [ "$1" -ge 1 ] && [ "$1" -le 65535 ]; }
port_busy() { ss -ltn 2>/dev/null | awk 'NR>1{print $4}' | grep -Eq "[:.]$1\$"; }
is_port "$API_PORT"  || bad "server/.env PORT must be a port number (1-65535), it is '$API_PORT'."
is_port "$HTTP_PORT" || bad "DEPLOY_HTTP_PORT must be a port number (1-65535), it is '$HTTP_PORT'."
[ "$API_PORT" != "$HTTP_PORT" ] || bad "PORT and DEPLOY_HTTP_PORT are both $API_PORT; they must differ."
[ "$API_PORT" != "3000" ] || bad "PORT is 3000, which PayMe's API uses on this server. Use another port such as 3100."
[ "$HTTP_PORT" != "443" ] || bad "DEPLOY_HTTP_PORT 443 is for HTTPS, which this script does not set up. Use another port."
{ [ "$HTTP_PORT" != "80" ] || [ -n "$HOST_NAME" ]; } || bad "Port 80 belongs to PayMe's site. Use another DEPLOY_HTTP_PORT, or set DEPLOY_HOST_NAME to give TechNews its own host name on port 80."
case "$DB_URL" in postgres://*|postgresql://*) ;; *) bad "server/.env DATABASE_URL must start with postgresql://" ;; esac
DB_PARTS=$(node -e 'try{const u=new URL(process.argv[1]);console.log([decodeURIComponent(u.username),decodeURIComponent(u.password),u.hostname,u.port||"5432",decodeURIComponent(u.pathname.slice(1))].join("\n"))}catch{}' "$DB_URL_PLAIN")
DB_USER=$(printf '%s\n' "$DB_PARTS" | sed -n 1p); DB_PASS=$(printf '%s\n' "$DB_PARTS" | sed -n 2p); DB_HOST=$(printf '%s\n' "$DB_PARTS" | sed -n 3p)
DB_PORT=$(printf '%s\n' "$DB_PARTS" | sed -n 4p); DB_NAME=$(printf '%s\n' "$DB_PARTS" | sed -n 5p)
if [ -z "$DB_NAME" ] || [ -z "$DB_USER" ]; then bad "DATABASE_URL could not be read (a password with @ : / # must be written as %40 %3A %2F %23)."; fi
case "$(printf '%s' "$DB_NAME" | tr 'A-Z' 'a-z')" in payme|postgres|template0|template1) bad "DATABASE_URL points at the database '$DB_NAME'. TechNews needs its own database (for example techfeed)." ;; esac
case "$(printf '%s' "$DB_USER" | tr 'A-Z' 'a-z')" in postgres) bad "DATABASE_URL uses the 'postgres' superuser. Use its own user (for example techfeed)." ;; esac
case "$(printf '%s' "$SERVICE" | tr 'A-Z' 'a-z')" in payme-api|payme-*|postgresql|nginx) bad "DEPLOY_SERVICE_NAME '$SERVICE' belongs to another service; use technews-api." ;; esac
case "$SERVICE$HOST_NAME" in *[!A-Za-z0-9._-]*) bad "DEPLOY_SERVICE_NAME / DEPLOY_HOST_NAME may only contain letters, digits, dot, dash and underscore." ;; esac
for d in "$WEB_DIR" "$LOG_DIR" "$BK_DIR"; do
  case "$d" in /var/www/payme*|/var/log/payme*|/var/backups/payme*|/opt/payme*) bad "$d is a PayMe folder. Use TechNews's own folders." ;; esac
  case "$d" in /|/etc|/usr|/var|/home|/opt|/root|"$ROOT"|"$ROOT"/*) bad "'$d' is not a safe folder for the web files, logs or backups (it is the project or a system folder)." ;; esac
  case "$d" in /*) ;; *) bad "'$d' must be an absolute path." ;; esac
done
if [ "$FIRST" -eq 1 ]; then
  port_busy "$API_PORT" && bad "Port $API_PORT (PORT in server/.env) is already in use by another program. Pick a free port."
  port_busy "$HTTP_PORT" && [ -z "$HOST_NAME" ] && bad "Port $HTTP_PORT is already in use. Choose another DEPLOY_HTTP_PORT."
  # Never take over files that belong to something else.
  if [ -e "$UNIT_FILE" ] && ! grep -q "$MARK" "$UNIT_FILE" 2>/dev/null; then bad "$UNIT_FILE already exists and was not made by this script. Choose another DEPLOY_SERVICE_NAME."; fi
  if [ -e "$NGINX_AVAILABLE" ] && ! grep -q "$MARK" "$NGINX_AVAILABLE" 2>/dev/null; then bad "$NGINX_AVAILABLE already exists and was not made by this script."; fi
fi
FREE_MB=$(df -Pm "$ROOT" 2>/dev/null | awk 'NR==2{print $4}'); case "$FREE_MB" in ''|*[!0-9]*) ;; *) [ "$FREE_MB" -ge 2048 ] || bad "Less than 2 GB free on this drive ($FREE_MB MB); the build needs room." ;; esac
if [ ${#PROBLEMS[@]} -gt 0 ]; then
  printf '\n\033[1;31mFix these in .env / server/.env, then run again:\033[0m\n' >&2
  for p in "${PROBLEMS[@]}"; do printf '  - %s\n' "$p" >&2; done
  exit 1
fi
if [ -f client1/.env ]; then case "$(read_env client1/.env VITE_API_BASE_URL)" in ''|/*) ;; *) warn "client1/.env sets VITE_API_BASE_URL to an address; the security headers only allow the site's own /api." ;; esac; fi
for f in .env server/.env; do git check-ignore -q "$f" 2>/dev/null || { [ -f "$f" ] && warn "'$f' is not ignored by git. Add it to .gitignore so it is never committed."; } || true; done
if [ -n "$(git status --porcelain --untracked-files=no 2>/dev/null)" ]; then warn "This folder has local edits to tracked files; the next git pull may refuse. Commit or discard them."; fi
chmod 600 server/.env 2>/dev/null || true; [ ! -f .env ] || chmod 600 .env
ok "settings look right; server/.env is readable by you only"

# ------------------------------------------------------------------ first-time setup: database, folders, service, nginx site
if [ "$FIRST" -eq 1 ]; then
  step "Creating TechNews's own database '$DB_NAME' and user '$DB_USER'"
  case "$DB_HOST" in
    localhost|127.0.0.1|::1)
      # CREATE ... only when missing; the password is passed as a psql variable, never typed into a command line of its own.
      sudo -u postgres psql -X -v ON_ERROR_STOP=1 -v role="$DB_USER" -v pw="$DB_PASS" -v db="$DB_NAME" >/dev/null <<'SQL'
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'role', :'pw') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = :'role') \gexec
SELECT format('CREATE DATABASE %I OWNER %I', :'db', :'role') WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = :'db') \gexec
SQL
      ok "database '$DB_NAME' (owner '$DB_USER') is ready" ;;
    *) warn "DATABASE_URL points at '$DB_HOST', not this server, so the database and user are not created here. They must already exist." ;;
  esac

  step "Creating the folders"
  sudo mkdir -p "$WEB_DIR" "$LOG_DIR" "$BK_DIR"
  sudo chown -R "$APP_USER":"$APP_USER" "$WEB_DIR" "$LOG_DIR" "$BK_DIR"
  chmod 700 "$BK_DIR"
  ok "$WEB_DIR, $LOG_DIR, $BK_DIR"

  step "Installing the service '$SERVICE'"
  # The unit starts the API as you, from server/ (where server/.env is read). Logs go to $LOG_DIR.
  sudo tee "$UNIT_FILE" >/dev/null <<EOF
# TechNews API ($MARK)
[Unit]
Description=TechNews API
After=network.target postgresql.service
Requires=postgresql.service

[Service]
Type=simple
User=$APP_USER
WorkingDirectory=$SERVER_DIR
Environment=NODE_ENV=production
ExecStart=$NODE_BIN dist/src/server.js
Restart=on-failure
RestartSec=5
StandardOutput=append:$LOG_DIR/api.log
StandardError=append:$LOG_DIR/api-error.log
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
EOF
  sudo systemctl daemon-reload
  sudo systemctl enable "$SERVICE" >/dev/null 2>&1
  # Later updates restart only this service without a password prompt (same idea as PayMe's setup).
  SUDOERS="/etc/sudoers.d/technews-deploy"
  echo "$APP_USER ALL=(root) NOPASSWD: /usr/bin/systemctl restart $SERVICE, /usr/bin/systemctl status $SERVICE, /usr/bin/systemctl is-active $SERVICE" | sudo tee "$SUDOERS" >/dev/null
  sudo chmod 440 "$SUDOERS"
  sudo visudo -cf "$SUDOERS" >/dev/null 2>&1 || { sudo rm -f "$SUDOERS"; warn "Could not install the passwordless restart rule; updates will ask for your sudo password."; }
  ok "service '$SERVICE' installed and enabled (not started yet)"
fi

# ------------------------------------------------------------------ install
step "Installing dependencies (server and client)"
(cd "$SERVER_DIR" && npm ci)
(cd "$CLIENT_DIR" && npm ci)

# The database must answer with these credentials before anything is built or migrated.
step "Checking the database connection"
(cd "$SERVER_DIR" && DB_URL_CHECK="$DB_URL_PLAIN" node -e '
  const { Pool } = require("pg");
  const pool = new Pool({ connectionString: process.env.DB_URL_CHECK, connectionTimeoutMillis: 8000 });
  pool.query("select current_database() db, version() v").then(
    (r) => { console.log("    ok  connected to database \"" + r.rows[0].db + "\" (" + r.rows[0].v.split(",")[0] + ")"); return pool.end(); },
    (e) => { console.error("    " + (e.code === "28P01" ? "wrong user/password in DATABASE_URL (write @ as %40)" : e.code === "3D000" ? "the database does not exist: run with --first-time to create it" : e.code === "ECONNREFUSED" ? "PostgreSQL is not running on that host/port" : e.message)); process.exit(1); });
') || die "Cannot connect to PostgreSQL with the DATABASE_URL in server/.env (see the reason above). Nothing was changed."

# ------------------------------------------------------------------ backup before touching the database
if [ "$MIGRATE" -eq 1 ] && [ "$BACKUP" -eq 1 ] && [ "$FIRST" -eq 0 ]; then
  step "Backing up the database before migrating"
  mkdir -p "$BK_DIR"
  FILE="$BK_DIR/technews-pre-deploy-$(date +%Y%m%d-%H%M%S).dump"
  pg_dump --format=custom --file="$FILE" "$DB_URL_PLAIN" || die "Backup failed; nothing was changed. Fix it or use --no-backup."
  chmod 600 "$FILE"
  ok "saved $FILE"
  # keep the 14 newest backups of TechNews only
  ls -1t "$BK_DIR"/technews-pre-deploy-*.dump 2>/dev/null | tail -n +15 | xargs -r rm -f
fi

# ------------------------------------------------------------------ build
if [ "$TESTS" -eq 1 ]; then step "Server tests"; (cd "$SERVER_DIR" && npm test); fi
step "Building the server (Prisma client, then TypeScript)"
(cd "$SERVER_DIR" && npx prisma generate && npm run build)
step "Building the web app (typecheck, then Vite)"
(cd "$CLIENT_DIR" && npm run build)
[ -f "$CLIENT_DIR/dist/index.html" ] || die "The web build did not produce client1/dist/index.html."
[ -f "$SERVER_DIR/dist/src/server.js" ] || die "The server build did not produce server/dist/src/server.js."

# ------------------------------------------------------------------ database
if [ "$MIGRATE" -eq 1 ]; then
  step "Applying database migrations"
  (cd "$SERVER_DIR" && npx prisma migrate deploy)
  ok "database is up to date"
else
  step "Skipping migrations (--skip-migrate)"
fi

# ------------------------------------------------------------------ publish the web app
step "Publishing the web app to $WEB_DIR"
[ -d "$WEB_DIR" ] || die "$WEB_DIR does not exist. Run once with --first-time."
rsync -a --delete "$CLIENT_DIR/dist/" "$WEB_DIR/"
ok "web files copied"

# ------------------------------------------------------------------ nginx security headers (managed on every deploy)
step "Updating TechNews nginx security headers"
sudo mkdir -p /etc/nginx/snippets
HEADERS_TMP=$(mktemp)
cat > "$HEADERS_TMP" <<'EOF'
# TechNews security headers (managed by TechNews deploy.sh)
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; font-src 'self' data:; connect-src 'self' https://nominatim.openstreetmap.org; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(self)" always;
EOF
if ! sudo cmp -s "$HEADERS_TMP" "$HEADERS_SNIPPET"; then
  sudo install -m 644 "$HEADERS_TMP" "$HEADERS_SNIPPET"
  if [ "$FIRST" -eq 0 ]; then
    if sudo nginx -t >/dev/null 2>&1; then
      sudo systemctl reload nginx
      ok "nginx reloaded with the updated TechNews browser permissions"
    else
      rm -f "$HEADERS_TMP"
      sudo nginx -t || true
      die "nginx rejected the updated TechNews security headers. The running nginx configuration was not reloaded."
    fi
  fi
else
  ok "nginx security headers are already up to date"
fi
rm -f "$HEADERS_TMP"

# ------------------------------------------------------------------ nginx site (first time only; later deploys never touch the site config)
if [ "$FIRST" -eq 1 ]; then
  step "Adding the nginx site '$SITE_NAME' on port $HTTP_PORT"
  TEMPLATE=$(mktemp)
  cat > "$TEMPLATE" <<'EOF'
# TechNews: nginx serves the built web app and forwards /api/* to the API on 127.0.0.1. Unlike PayMe's site, the /api prefix is KEPT,
# because TechNews's API itself starts with /api. (managed by TechNews deploy.sh)
server {
    listen __HTTP_PORT__;
    listen [::]:__HTTP_PORT__;
    server_name __SERVER_NAME__;

    root __WEB_DIR__;
    index index.html;
    server_tokens off;
    client_max_body_size 32m;

    # Live updates (server-sent events): never buffer, keep the connection open.
    location ~ ^/api/(news/events|events/stream)$ {
        proxy_pass http://127.0.0.1:__API_PORT__;
        proxy_http_version 1.1;
        proxy_set_header Connection "";
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_buffering off;
        proxy_cache off;
        proxy_read_timeout 3600s;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:__API_PORT__;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    location /images/ {
        proxy_pass http://127.0.0.1:__API_PORT__;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 60s;
    }

    # Hashed build files: cache for a year. index.html: never cache (new deploys must show at once).
    location /assets/ {
        add_header Cache-Control "public, max-age=31536000, immutable";
        include /etc/nginx/snippets/technews-headers.conf;
    }

    location / {
        try_files $uri /index.html;
        add_header Cache-Control "no-cache";
        include /etc/nginx/snippets/technews-headers.conf;
    }
}
EOF
  SERVER_NAME_VALUE="${HOST_NAME:-_}"
  sed -e "s#__HTTP_PORT__#$HTTP_PORT#g" -e "s#__SERVER_NAME__#$SERVER_NAME_VALUE#g" -e "s#__WEB_DIR__#$WEB_DIR#g" -e "s#__API_PORT__#$API_PORT#g" "$TEMPLATE" | sudo tee "$NGINX_AVAILABLE" >/dev/null
  rm -f "$TEMPLATE"
  sudo ln -sf "$NGINX_AVAILABLE" "$NGINX_ENABLED"
  # Never leave nginx broken: it also serves PayMe. If the test fails, take our site out again and stop.
  if sudo nginx -t >/dev/null 2>&1; then
    sudo systemctl reload nginx
    ok "nginx reloaded with the new site (PayMe's site was not changed)"
  else
    sudo rm -f "$NGINX_ENABLED" "$NGINX_AVAILABLE"
    sudo nginx -t || true
    die "nginx rejected the new site, so it was removed again. PayMe is unaffected. See the message above."
  fi
  if command -v ufw >/dev/null && sudo ufw status | grep -q "Status: active"; then
    sudo ufw allow "$HTTP_PORT"/tcp >/dev/null && ok "firewall: port $HTTP_PORT opened"
  fi
fi

# ------------------------------------------------------------------ (re)start the API
step "Restarting the API service '$SERVICE'"
if [ "$FIRST" -eq 1 ]; then sudo systemctl restart "$SERVICE"; else sudo systemctl restart "$SERVICE" || die "Could not restart $SERVICE. Run: sudo systemctl status $SERVICE"; fi
ok "service restarted (logs in $LOG_DIR)"

# ------------------------------------------------------------------ smoke test
step "Checking it works"
# At start the server first fetches the news feeds and only then starts listening, so give it up to 3 minutes.
API_UP=0; LAST_ERR=""
for i in $(seq 1 90); do
  if LAST_ERR=$(curl -sS -f --max-time 5 -o /dev/null "http://127.0.0.1:$API_PORT/api/news?limit=1" 2>&1); then API_UP=1; break; fi
  systemctl is-active --quiet "$SERVICE" || { sudo systemctl status "$SERVICE" --no-pager -l | tail -15 || true; die "The service '$SERVICE' stopped. See $LOG_DIR/api-error.log and the lines above."; }
  sleep 2
done
[ "$API_UP" -eq 1 ] && ok "API answered /api/news" || die "The API is not answering after 3 minutes (last error: ${LAST_ERR:-none}). Look at $LOG_DIR/api-error.log and $LOG_DIR/api.log."
HOST_HDR="${HOST_NAME:-localhost}"
CODE=$(curl -sS --max-time 10 -o /dev/null -w "%{http_code}" -H "Host: $HOST_HDR" "http://127.0.0.1:$HTTP_PORT/api/news?limit=1" 2>/dev/null || true)
[ "$CODE" = "200" ] && ok "site proxy /api/news -> 200" || die "nginx answered '${CODE:-nothing}' instead of 200 on port $HTTP_PORT. Check: sudo nginx -t, and $NGINX_AVAILABLE."
PAGE=$(curl -sS --max-time 10 -H "Host: $HOST_HDR" "http://127.0.0.1:$HTTP_PORT/" 2>/dev/null || true)
case "$PAGE" in *'id="root"'*) ok "site serves the web page" ;; *) die "The site did not return the TechNews page. Check that $WEB_DIR holds index.html." ;; esac
# PayMe must still be fine.
if [ "$PAYME_UNIT_PRESENT" -eq 1 ]; then systemctl is-active --quiet payme-api && ok "PayMe's service is still running" || warn "PayMe's service payme-api is not active. This script did not touch it; check: systemctl status payme-api"; fi

IP=$(hostname -I 2>/dev/null | awk '{print $1}')
printf '\n\033[1;32mTechNews is deployed.\033[0m\n    Open: http://%s:%s\n    Service: %s   (sudo systemctl restart %s)\n    Logs: %s\n' "${HOST_NAME:-${IP:-this-server}}" "$HTTP_PORT" "$SERVICE" "$SERVICE" "$LOG_DIR"
