#!/usr/bin/env bash
# Publish TechNews (TechFeed TV dashboard) on a Windows server with IIS, next to other apps such as PayMe, without touching them.
#
#   IIS serves the built web app (client1, static files) and forwards  /api/*  to the API (server), which runs as a Windows
#   scheduled task (starts at boot, restarts on failure) on a local port. PostgreSQL holds its own database.
#
#   ./deploy.sh --first-time            one-time setup + full deploy (IIS site, app pool, proxy, firewall rule, API task)
#   ./deploy.sh                         update: backup -> install -> build -> migrate -> publish web -> restart API
#   ./deploy.sh --with-tests            update, and run the server tests first
#   ./deploy.sh --skip-migrate          do not touch the database
#   ./deploy.sh --no-backup             do not take the pre-migration database backup
#   ./deploy.sh --no-pull               do not run "git pull" first (by default it fetches the latest code)
#
# Run from Git Bash opened "as administrator" on the server, inside this TechNews folder (clone it to its own folder,
# never inside another app's folder).
#
# Two settings files, neither is committed:
#   server/.env   (the app itself)
#       PORT=3100                                   the API's local port; must be free and different from every other app's
#       DATABASE_URL=postgresql://USER:PASS@localhost:5432/techfeed?schema=public     its OWN database and user (create them first)
#   .env          (this script, in the TechNews folder; all DEPLOY_* are required unless marked optional)
#       DEPLOY_SITE_NAME=TechNews                   IIS site and app pool name (must not be another app's site)
#       DEPLOY_WEB_DIR=deploy/web                   where the built web files are copied (relative to this folder is fine)
#       DEPLOY_HTTP_PORT=8080                       the site's port. Port 80 is fine only when DEPLOY_HOST_HEADER is set
#       DEPLOY_HOST_HEADER=news.example.com         optional: site host name (lets this site share a port with another site)
#       DEPLOY_SERVICE_NAME=TechNewsApi             scheduled task name (must not be another app's task)
#       DEPLOY_LOG_DIR=deploy/logs                  api.log and api-error.log go here
#       DEPLOY_HTTPS_PORT=                          optional: turns HTTPS on (e.g. 8443)
#       DEPLOY_CERT_THUMBPRINT=                     optional: a certificate already in Local Computer > Personal (40 hex characters)
#       DEPLOY_HTTPS_NAMES=                         optional: names/addresses for a self-signed certificate when no thumbprint is given
#       PG_DUMP_PATH=C:/Program Files/PostgreSQL/16/bin/pg_dump.exe      optional: needed for the pre-migration backup
#       BACKUP_DIR=C:/backups/technews              optional: where those backups go
#   client1/.env  (optional) VITE_* values baked into the web bundle; keep VITE_API_BASE_URL=/api (the default).
#   Keep .env, deploy/ and server/.env out of git (add them to .gitignore).
#
# One-time prerequisites on the server (the script checks and tells you what is missing):
#   Node.js >= 20 with npm, Git for Windows, PostgreSQL, IIS with "URL Rewrite" and "Application Request Routing".
#   First create the database and user, e.g. in psql:
#       CREATE ROLE techfeed LOGIN PASSWORD '...';   CREATE DATABASE techfeed OWNER techfeed;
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
    -h|--help) sed -n 2,11p "$0"; exit 0 ;;
    *) echo "Unknown option: $1 (see --help)"; exit 2 ;;
  esac
  shift
done

step() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }
ok()   { printf '    \033[32mok\033[0m  %s\n' "$*"; }
warn() { printf '    \033[33mwarn\033[0m %s\n' "$*"; }
die()  { printf '\n\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

# ------------------------------------------------------------------ latest code
# Pull first, then start this script again, because the pull may have replaced deploy.sh itself.
if [ "$PULL" -eq 1 ] && [ -z "${TECHNEWS_PULLED:-}" ]; then
  step "Getting the latest code (git pull)"
  command -v git >/dev/null || die "Git is not installed (use --no-pull to skip this step)."
  git pull --ff-only || die "git pull failed. Fix it (for example local edits to tracked files), or run with --no-pull."
  TECHNEWS_PULLED=1 exec bash "$0" "${ORIGINAL_ARGS[@]}"
fi

# ------------------------------------------------------------------ tools and rights
step "Checking the server"
case "$(uname -s)" in MINGW*|MSYS*|CYGWIN*) ;; *) die "This script is for a Windows server (run it from Git Bash)." ;; esac
net session >/dev/null 2>&1 || die "Open Git Bash as administrator (right-click > Run as administrator)."
command -v node >/dev/null || die "Node.js is not installed (need >= 20)."
[ "$(node -p "process.versions.node.split('.')[0]")" -ge 20 ] || die "Node $(node -v) is too old; need >= 20."
command -v npm >/dev/null || die "npm is not installed (it comes with Node.js)."
command -v curl >/dev/null || die "curl is not available (it ships with Git for Windows)."
[ -d "$SERVER_DIR" ] && [ -d "$CLIENT_DIR" ] || die "Run this script from the TechNews folder (it needs the server/ and client1/ folders next to it)."
ok "node $(node -v), npm $(npm -v), running as administrator"
if [ "$FIRST" -eq 1 ]; then
  [ -d "/c/Program Files/IIS/Application Request Routing" ] || die "IIS Application Request Routing is not installed (needed for the /api proxy). Install ARR 3.0 and URL Rewrite 2.1."
  [ -f "/c/Windows/System32/inetsrv/rewrite.dll" ] || [ -d "/c/Program Files/IIS/URL Rewrite" ] || [ -f "/c/Windows/System32/inetsrv/config/schema/rewrite_schema.xml" ] || warn "Could not confirm IIS URL Rewrite is installed; the site will not route until it is."
fi

# ------------------------------------------------------------------ settings
step "Reading the settings"
[ -f .env ] || die ".env not found in $ROOT. Create it with the DEPLOY_* values listed at the top of this script."
[ -f server/.env ] || die "server/.env not found. Create it from server/.env.example (PORT and DATABASE_URL)."
# read_env FILE KEY  ->  the value of KEY in FILE (empty if absent); quotes around the value are removed
read_env() {
  node -e '
    const fs=require("fs"); const v={};
    for (const line of fs.readFileSync(process.argv[1],"utf8").split(/\r?\n/)) { const m=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/); if(m&&!line.trim().startsWith("#")) v[m[1]]=m[2].replace(/^"(.*)"$/,"$1").replace(/^'\''(.*)'\''$/,"$1"); }
    process.stdout.write(v[process.argv[2]]??"");
  ' "$1" "$2"
}
denv() { read_env "$ROOT/.env" "$1"; }
senv() { read_env "$SERVER_DIR/.env" "$1"; }
MISSING=()
for key in DEPLOY_SITE_NAME DEPLOY_WEB_DIR DEPLOY_HTTP_PORT DEPLOY_SERVICE_NAME DEPLOY_LOG_DIR; do [ -n "$(denv "$key")" ] || MISSING+=(".env:$key"); done
for key in PORT DATABASE_URL; do [ -n "$(senv "$key")" ] || MISSING+=("server/.env:$key"); done
[ ${#MISSING[@]} -eq 0 ] || die "Missing/empty: ${MISSING[*]}  (see the list at the top of this script)"
SITE=$(denv DEPLOY_SITE_NAME); WEB_DIR=$(denv DEPLOY_WEB_DIR); HTTP_PORT=$(denv DEPLOY_HTTP_PORT); HOST_HEADER=$(denv DEPLOY_HOST_HEADER)
SERVICE=$(denv DEPLOY_SERVICE_NAME); LOG_DIR=$(denv DEPLOY_LOG_DIR)
HTTPS_PORT=$(denv DEPLOY_HTTPS_PORT); CERT_THUMB=$(denv DEPLOY_CERT_THUMBPRINT); HTTPS_NAMES=$(denv DEPLOY_HTTPS_NAMES)
API_PORT=$(senv PORT); DB_URL=$(senv DATABASE_URL)
PG_DUMP=$(denv PG_DUMP_PATH); BK_DIR=$(denv BACKUP_DIR)
# Relative folders are taken from this folder, so nothing needs an absolute C:/ path.
abs_path() { case "$1" in /*|[A-Za-z]:*) printf '%s' "$1" ;; *) printf '%s/%s' "$ROOT" "$1" ;; esac; }
WEB_DIR=$(abs_path "$WEB_DIR"); LOG_DIR=$(abs_path "$LOG_DIR")
# libpq tools do not know Prisma's "?schema=public" part
DB_URL_PLAIN="${DB_URL%%\?*}"
ok "site '$SITE' on port $HTTP_PORT${HOST_HEADER:+ (host $HOST_HEADER)} -> $WEB_DIR ; API task '$SERVICE' on port $API_PORT"

# ------------------------------------------------------------------ validations (nothing is changed until all of these pass)
step "Validating the settings"
PROBLEMS=()
bad() { PROBLEMS+=("$*"); }
is_port() { case "$1" in ''|*[!0-9]*) return 1 ;; esac; [ "$1" -ge 1 ] && [ "$1" -le 65535 ]; }
port_busy() { netstat -ano 2>/dev/null | grep -Eq "[:.]$1[[:space:]].*LISTENING"; }
is_port "$API_PORT"  || bad "server/.env PORT must be a port number (1-65535), it is '$API_PORT'."
is_port "$HTTP_PORT" || bad ".env DEPLOY_HTTP_PORT must be a port number (1-65535), it is '$HTTP_PORT'."
[ "$API_PORT" != "$HTTP_PORT" ] || bad "PORT and DEPLOY_HTTP_PORT are both $API_PORT; they must differ."
[ "$API_PORT" != "3000" ] || warn "PORT is 3000, which PayMe uses by default. Make sure nothing else on this server uses it."
case "$DB_URL" in postgres://*|postgresql://*) ;; *) bad "server/.env DATABASE_URL must start with postgresql://" ;; esac
DB_NAME=$(node -e 'try{process.stdout.write(decodeURIComponent(new URL(process.argv[1]).pathname.slice(1)))}catch{}' "$DB_URL_PLAIN")
[ -n "$DB_NAME" ] || bad "DATABASE_URL could not be read (a password with @ : / # must be written as %40 %3A %2F %23)."
case "$(printf '%s' "$DB_NAME" | tr 'A-Z' 'a-z')" in payme|postgres|template0|template1) bad "DATABASE_URL points at the database '$DB_NAME'. TechNews needs its own database (for example techfeed)." ;; esac
case "$(printf '%s' "$SERVICE" | tr 'A-Z' 'a-z')" in paymeapi|paymetestapi) bad "DEPLOY_SERVICE_NAME '$SERVICE' is PayMe's task name; use TechNewsApi." ;; esac
case "$(printf '%s' "$SITE" | tr 'A-Z' 'a-z')" in payme|skpayroll-test) bad "DEPLOY_SITE_NAME '$SITE' is another app's site name; use TechNews." ;; esac
case "$SITE$SERVICE" in *[\'\"\&\;\|\<\>]*) bad "DEPLOY_SITE_NAME / DEPLOY_SERVICE_NAME must not contain quotes or & ; | < >." ;; esac
case "$HOST_HEADER" in *[!A-Za-z0-9.-]*) bad "DEPLOY_HOST_HEADER must be a plain host name such as news.example.com." ;; esac
# robocopy /MIR makes the web folder an exact copy of the build, so it must never be this folder or one that holds or sits inside it.
W="${WEB_DIR%/}"; R="${ROOT%/}"
if [ "$W" = "$R" ] || case "$R/" in "$W"/*) true ;; *) false ;; esac; then bad "DEPLOY_WEB_DIR ($WEB_DIR) is this folder or one that contains it; the copy would delete the project. Use a separate folder such as deploy/web."; fi
case "$W/" in "$R"/client1/*|"$R"/server/*|"$R"/node_modules/*|"$R"/.git/*) bad "DEPLOY_WEB_DIR must not be inside client1/, server/, node_modules/ or .git/ (got $WEB_DIR)." ;; esac
if [ -n "$HTTPS_PORT" ]; then
  is_port "$HTTPS_PORT" || bad "DEPLOY_HTTPS_PORT must be a port number (1-65535), it is '$HTTPS_PORT'."
  { [ "$HTTPS_PORT" != "$HTTP_PORT" ] && [ "$HTTPS_PORT" != "$API_PORT" ]; } || bad "DEPLOY_HTTPS_PORT must differ from DEPLOY_HTTP_PORT and PORT."
  if [ -n "$CERT_THUMB" ]; then printf '%s' "$CERT_THUMB" | grep -Eq '^[0-9A-Fa-f]{40}$' || bad "DEPLOY_CERT_THUMBPRINT must be 40 letters and digits (no spaces)."
  else [ -n "$HTTPS_NAMES" ] || bad "For HTTPS set DEPLOY_CERT_THUMBPRINT (a certificate you have) or DEPLOY_HTTPS_NAMES (names/addresses for a self-signed certificate)."; fi
elif [ -n "$CERT_THUMB$HTTPS_NAMES" ]; then
  warn "HTTPS settings are filled in but DEPLOY_HTTPS_PORT is empty, so HTTPS stays off."
fi
if [ "$FIRST" -eq 1 ]; then
  port_busy "$API_PORT" && bad "Port $API_PORT (PORT in server/.env) is already in use by another program. Pick a free port."
  # A port another IIS site already uses can be shared only by giving this site its own host name.
  if port_busy "$HTTP_PORT" && [ -z "$HOST_HEADER" ]; then bad "Port $HTTP_PORT is already in use (another site?). Choose another DEPLOY_HTTP_PORT, or set DEPLOY_HOST_HEADER to give this site its own host name."; fi
  if [ -n "$HTTPS_PORT" ] && port_busy "$HTTPS_PORT" && [ -z "$HOST_HEADER" ]; then bad "Port $HTTPS_PORT is already in use. Choose another DEPLOY_HTTPS_PORT, or set DEPLOY_HOST_HEADER."; fi
fi
FREE_MB=$(df -Pm "$ROOT" 2>/dev/null | awk 'NR==2{print $4}'); case "$FREE_MB" in ''|*[!0-9]*) ;; *) [ "$FREE_MB" -ge 2048 ] || bad "Less than 2 GB free on this drive ($FREE_MB MB); the build needs room." ;; esac
if [ ${#PROBLEMS[@]} -gt 0 ]; then
  printf '\n\033[1;31mFix these in .env / server/.env, then run again:\033[0m\n' >&2
  for p in "${PROBLEMS[@]}"; do printf '  - %s\n' "$p" >&2; done
  exit 1
fi
if [ -f client1/.env ]; then case "$(read_env client1/.env VITE_API_BASE_URL)" in ''|/*) ;; *) warn "client1/.env sets VITE_API_BASE_URL to an address; the security headers below only allow the site's own /api." ;; esac; fi
for f in .env server/.env deploy; do git check-ignore -q "$f" 2>/dev/null || warn "'$f' is not ignored by git. Add it to .gitignore so it is never committed."; done
if [ -n "$(git status --porcelain --untracked-files=no 2>/dev/null)" ]; then warn "This folder has local edits to tracked files; the next git pull may refuse. Commit or discard them."; fi
ok "settings look right"

# ------------------------------------------------------------------ keep the secrets private
# server/.env holds the database password and backups hold the data. Only Administrators and the system account may read them.
step "Restricting who can read the settings files and the backups"
lock_down() {
  local target="$1" flags="$2"
  [ -e "$target" ] || return 0
  local win; win=$(cygpath -w "$target")
  if MSYS2_ARG_CONV_EXCL='*' icacls "$win" /inheritance:r /grant:r "*S-1-5-32-544:${flags}F" "*S-1-5-18:${flags}F" >/dev/null 2>&1; then
    ok "only Administrators and the system account can read $win"
  else
    warn "Could not restrict access to $win. Set it by hand: remove other users, keep only Administrators and SYSTEM."
  fi
}
lock_down "$ROOT/.env" ""
lock_down "$SERVER_DIR/.env" ""
if [ -n "$BK_DIR" ]; then mkdir -p "$BK_DIR" 2>/dev/null || true; lock_down "$BK_DIR" "(OI)(CI)"; fi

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
    (e) => { console.error("    " + (e.code === "28P01" ? "wrong user/password in DATABASE_URL (write @ as %40)" : e.code === "3D000" ? "the database does not exist: create it first (CREATE DATABASE techfeed OWNER techfeed;)" : e.code === "ECONNREFUSED" ? "PostgreSQL is not running on that host/port" : e.message)); process.exit(1); });
') || die "Cannot connect to PostgreSQL with the DATABASE_URL in server/.env (see the reason above). Nothing was changed."

# ------------------------------------------------------------------ backup before touching the database
if [ "$MIGRATE" -eq 1 ] && [ "$BACKUP" -eq 1 ] && [ "$FIRST" -eq 0 ]; then
  step "Backing up the database before migrating"
  if [ -n "$PG_DUMP" ] && [ -n "$BK_DIR" ] && [ -f "$PG_DUMP" ]; then
    FILE="$BK_DIR/technews-pre-deploy-$(date +%Y%m%d-%H%M%S).dump"
    "$PG_DUMP" --format=custom --file="$FILE" "$DB_URL_PLAIN" || die "Backup failed; nothing was changed. Fix it or use --no-backup."
    ok "saved $FILE"
  else
    warn "PG_DUMP_PATH / BACKUP_DIR are not set (or the file is missing), so no backup was taken. Use --no-backup to silence this."
  fi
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
WIN_SRC=$(cygpath -w "$CLIENT_DIR/dist"); WIN_DST=$(cygpath -w "$WEB_DIR")
mkdir -p "$WEB_DIR"
# /MIR makes the folder an exact copy; web.config is rewritten below so it is excluded from the purge.
MSYS2_ARG_CONV_EXCL='*' robocopy "$WIN_SRC" "$WIN_DST" /MIR /XF web.config /NFL /NDL /NJH /NJS /NP >/dev/null || [ $? -lt 8 ] || die "Copy to $WEB_DIR failed."

cat > "$WEB_DIR/web.config" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <!-- /api/... goes to the TechNews API. Unlike some apps, TechNews's API itself starts with /api, so the prefix is KEPT -->
        <rule name="TechNews API" stopProcessing="true">
          <match url="^api/(.*)" />
          <action type="Rewrite" url="http://127.0.0.1:${API_PORT}/api/{R:1}" />
        </rule>
        <!-- single-page app: any other URL that is not a real file serves index.html -->
        <rule name="SPA fallback" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/index.html" />
        </rule>
      </rules>
    </rewrite>
    <staticContent>
      <remove fileExtension=".woff2" /><mimeMap fileExtension=".woff2" mimeType="font/woff2" />
    </staticContent>
    <httpProtocol>
      <customHeaders>
        <remove name="X-Powered-By" />
        <!-- only our own scripts run; news pictures come from other sites, so images may load from any http(s) address -->
        <add name="Content-Security-Policy" value="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https: http:; font-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" />
        <add name="X-Content-Type-Options" value="nosniff" />
        <add name="X-Frame-Options" value="DENY" />
        <add name="Referrer-Policy" value="no-referrer" />
        <add name="Permissions-Policy" value="camera=(), microphone=(), geolocation=()" />
      </customHeaders>
    </httpProtocol>
  </system.webServer>
  <!-- The API (helmet) sends its own security headers; clear the web app's here so a response never carries two copies -->
  <location path="api">
    <system.webServer>
      <httpProtocol>
        <customHeaders>
          <clear />
        </customHeaders>
      </httpProtocol>
    </system.webServer>
  </location>
</configuration>
EOF
ok "web files and web.config written"

# ------------------------------------------------------------------ API as a scheduled task
step "Installing/updating the API task '$SERVICE'"
mkdir -p "$LOG_DIR"
NODE_EXE=$(cygpath -w "$(command -v node)"); API_DIR=$(cygpath -w "$SERVER_DIR"); LOGS=$(cygpath -w "$LOG_DIR")
PS_FILE=$(mktemp --suffix=.ps1)
cat > "$PS_FILE" <<EOF
\$ErrorActionPreference = 'Stop'
# cmd keeps the working folder (the server reads server/.env from there) and writes the log files.
\$cmd = '/c cd /d "$API_DIR" && "$NODE_EXE" dist\src\server.js >> "$LOGS\api.log" 2>> "$LOGS\api-error.log"'
\$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument \$cmd
\$trigger = New-ScheduledTaskTrigger -AtStartup
\$principal = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
\$settings = New-ScheduledTaskSettingsSet -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries
Stop-ScheduledTask -TaskName '$SERVICE' -ErrorAction SilentlyContinue
# TechNews runs timers inside the process, so only one copy may ever run. Stop only node processes that run THIS server's file.
Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { \$_.CommandLine -like '*dist\src\server.js*' } | ForEach-Object { Stop-Process -Id \$_.ProcessId -Force }
Register-ScheduledTask -TaskName '$SERVICE' -Action \$action -Trigger \$trigger -Principal \$principal -Settings \$settings -Force | Out-Null
Start-ScheduledTask -TaskName '$SERVICE'
EOF
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PS_FILE")" || die "Could not set up the API task (see the message above)."
rm -f "$PS_FILE"
ok "API task running (logs in $LOG_DIR)"

# ------------------------------------------------------------------ IIS site
if [ "$FIRST" -eq 1 ]; then
  step "Creating the IIS site '$SITE'"
  PS_FILE=$(mktemp --suffix=.ps1)
  cat > "$PS_FILE" <<EOF
\$ErrorActionPreference = 'Stop'
Import-Module WebAdministration
\$pool = '$SITE'
if (-not (Test-Path "IIS:\\AppPools\\\$pool")) { New-WebAppPool -Name \$pool | Out-Null }
Set-ItemProperty "IIS:\\AppPools\\\$pool" -Name managedRuntimeVersion -Value ''     # static files only: no .NET
if (Test-Path "IIS:\\Sites\\$SITE") {
  # never take over a site that belongs to another app
  \$existing = (Get-Item "IIS:\\Sites\\$SITE").physicalPath
  if (\$existing.TrimEnd('\\') -ne '$WIN_DST'.TrimEnd('\\')) { throw "An IIS site called '$SITE' already exists and serves another folder (\$existing). Choose another DEPLOY_SITE_NAME." }
} else {
  New-Website -Name '$SITE' -PhysicalPath '$WIN_DST' -ApplicationPool \$pool -Port $HTTP_PORT -HostHeader '$HOST_HEADER' | Out-Null
}
# the ARR reverse proxy is switched on once for the whole server (already on if another app uses it)
Set-WebConfigurationProperty -PSPath 'MACHINE/WEBROOT/APPHOST' -Filter 'system.webServer/proxy' -Name enabled -Value \$true
Start-Website -Name '$SITE' -ErrorAction SilentlyContinue
if (-not (Get-NetFirewallRule -DisplayName 'TechNews HTTP $HTTP_PORT' -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName 'TechNews HTTP $HTTP_PORT' -Direction Inbound -Protocol TCP -LocalPort $HTTP_PORT -Action Allow | Out-Null
}
EOF
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PS_FILE")" || die "IIS setup failed (see the message above). Nothing of the other sites was changed."
  rm -f "$PS_FILE"
  ok "site, app pool, proxy and firewall rule are set"
else
  # Recycle only THIS site's application pool: a server-wide "iisreset" would briefly interrupt every other site on the machine.
  MSYS2_ARG_CONV_EXCL='*' powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "Import-Module WebAdministration; if (Test-Path 'IIS:\\AppPools\\$SITE') { Restart-WebAppPool -Name '$SITE' }" >/dev/null 2>&1 && ok "site '$SITE' refreshed" || warn "site refresh skipped"
fi

# The news page gets live updates through an event stream (/api/news/events). The ARR proxy collects a response before passing
# it on; switched off for this site only, updates arrive at once and no other site is affected. If it cannot be set, the page
# still works: it asks for news again every few minutes.
step "Letting the live-update stream through the proxy (this site only)"
PS_FILE=$(mktemp --suffix=.ps1)
cat > "$PS_FILE" <<EOF
Import-Module WebAdministration
try {
  Set-WebConfigurationProperty -PSPath 'MACHINE/WEBROOT/APPHOST' -Location '$SITE' -Filter 'system.webServer/proxy' -Name responseBufferLimit -Value 0
  Write-Output 'set'
} catch { Write-Output ('failed: ' + \$_.Exception.Message); exit 3 }
EOF
if powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PS_FILE")" >/dev/null 2>&1; then ok "live updates are not held back by the proxy"
else warn "Could not turn off response buffering for '$SITE'. Live updates may be delayed; the page still refreshes on its own timer."; fi
rm -f "$PS_FILE"

# ------------------------------------------------------------------ HTTPS (optional)
if [ -n "$HTTPS_PORT" ]; then
  step "Setting up HTTPS on port $HTTPS_PORT"
  PS_FILE=$(mktemp --suffix=.ps1)
  cat > "$PS_FILE" <<'PSEOF'
param([string]$Site, [int]$Port, [string]$Thumbprint, [string]$Names, [string]$CerPath, [string]$HostHeader)
$ErrorActionPreference = 'Stop'
Import-Module WebAdministration
$store = 'Cert:\LocalMachine\My'
if ($Thumbprint) {
  $cert = Get-ChildItem $store | Where-Object { $_.Thumbprint -eq $Thumbprint.ToUpper() } | Select-Object -First 1
  if (-not $cert) { throw "No certificate with thumbprint $Thumbprint in Local Computer > Personal. Import the .pfx file there first." }
  if (-not $cert.HasPrivateKey) { throw 'That certificate has no private key on this server (import the .pfx, not the .cer).' }
  if ($cert.NotAfter -lt (Get-Date)) { throw "That certificate expired on $($cert.NotAfter.ToString('yyyy-MM-dd'))." }
} else {
  $wanted = @($Names.Split(',') | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  # Reuse the self-signed certificate made earlier when it still covers every name and has more than 30 days left.
  $cert = Get-ChildItem $store | Where-Object { $_.FriendlyName -eq 'TechNews HTTPS (self-signed)' -and $_.NotAfter -gt (Get-Date).AddDays(30) } | Where-Object {
    $san = ($_.Extensions | Where-Object { $_.Oid.Value -eq '2.5.29.17' }).Format($false)
    $covers = $true
    foreach ($n in $wanted) { if ($san -notmatch [regex]::Escape($n)) { $covers = $false } }
    $covers
  } | Select-Object -First 1
  if (-not $cert) {
    $san = ($wanted | ForEach-Object { if ($_ -match '^\d{1,3}(\.\d{1,3}){3}$') { "IPAddress=$_" } else { "DNS=$_" } }) -join '&'
    $cert = New-SelfSignedCertificate -Subject "CN=$($wanted[0])" -FriendlyName 'TechNews HTTPS (self-signed)' -CertStoreLocation $store -KeyAlgorithm RSA -KeyLength 2048 -HashAlgorithm SHA256 -KeyExportPolicy NonExportable -NotAfter (Get-Date).AddYears(2) -TextExtension @("2.5.29.17={text}$san", '2.5.29.37={text}1.3.6.1.5.5.7.3.1', '2.5.29.19={text}CA=false')
    Write-Output "Created a self-signed certificate for: $($wanted -join ', ')"
  }
  Export-Certificate -Cert $cert -FilePath $CerPath -Force | Out-Null
}
# Re-create only THIS site's binding, so it always carries the certificate chosen above. A host name makes it an SNI binding.
$info = "*:$($Port):$HostHeader"
$flags = 0; if ($HostHeader) { $flags = 1 }
Get-WebBinding -Name $Site -Protocol https | Where-Object { $_.bindingInformation -eq $info } | Remove-WebBinding
New-WebBinding -Name $Site -Protocol https -Port $Port -IPAddress '*' -HostHeader $HostHeader -SslFlags $flags
(Get-WebBinding -Name $Site -Protocol https | Where-Object { $_.bindingInformation -eq $info }).AddSslCertificate($cert.Thumbprint, 'My')
if (-not (Get-NetFirewallRule -DisplayName "TechNews HTTPS $Port" -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName "TechNews HTTPS $Port" -Direction Inbound -Protocol TCP -LocalPort $Port -Action Allow | Out-Null
}
Write-Output "HTTPS binding on port $Port uses certificate $($cert.Thumbprint) (valid until $($cert.NotAfter.ToString('yyyy-MM-dd')))"
PSEOF
  mkdir -p "$ROOT/deploy"
  MSYS2_ARG_CONV_EXCL='*' powershell.exe -NoProfile -ExecutionPolicy Bypass -File "$(cygpath -w "$PS_FILE")" -Site "$SITE" -Port "$HTTPS_PORT" -Thumbprint "$CERT_THUMB" -Names "$HTTPS_NAMES" -CerPath "$(cygpath -w "$ROOT/deploy/technews-server.cer")" -HostHeader "$HOST_HEADER" || die "HTTPS setup failed (see the message above)."
  rm -f "$PS_FILE"
  ok "HTTPS is set up on port $HTTPS_PORT"
fi

# ------------------------------------------------------------------ smoke test
step "Checking it works"
# At start the server first fetches the news feeds and only then starts listening, so give it up to 3 minutes.
API_UP=0; LAST_ERR=""
for i in $(seq 1 90); do
  for host in 127.0.0.1 localhost; do
    if LAST_ERR=$(curl -sS -f --max-time 5 -o /dev/null "http://$host:$API_PORT/api/news?limit=1" 2>&1); then API_UP=1; break 2; fi
  done
  sleep 2
done
[ "$API_UP" -eq 1 ] && ok "API answered /api/news" || die "The API is not answering after 3 minutes (last error: ${LAST_ERR:-none}). Look at $LOG_DIR/api-error.log and $LOG_DIR/api.log; test by hand with: curl http://127.0.0.1:$API_PORT/api/news?limit=1"
SITE_URL="http://127.0.0.1:$HTTP_PORT"
CODE=$(curl -sS --max-time 10 -o /dev/null -w "%{http_code}" -H "Host: ${HOST_HEADER:-localhost}" "$SITE_URL/api/news?limit=1" 2>/dev/null || true)
[ "$CODE" = "200" ] && ok "site proxy /api/news -> 200" || die "The IIS proxy answered '${CODE:-nothing}' instead of 200. Check the site binding/host header, that ARR + URL Rewrite are installed, and the web.config in $WEB_DIR."
PAGE=$(curl -sS --max-time 10 -H "Host: ${HOST_HEADER:-localhost}" "$SITE_URL/" 2>/dev/null || true)
case "$PAGE" in *'id="root"'*) ok "site serves the web page" ;; *) die "The site did not return the TechNews page. Check that the IIS site '$SITE' points at $WEB_DIR." ;; esac
if [ -n "$HTTPS_PORT" ]; then
  SCODE=$(curl -sk --max-time 10 -o /dev/null -w "%{http_code}" -H "Host: ${HOST_HEADER:-localhost}" "https://127.0.0.1:$HTTPS_PORT/api/news?limit=1" 2>/dev/null || true)
  [ "$SCODE" = "200" ] && ok "https://...:$HTTPS_PORT/api/news -> 200" || die "The secure address did not answer 200 (got '${SCODE:-nothing}'). Check the certificate and the binding in IIS Manager."
fi

printf '\n\033[1;32mTechNews is deployed.\033[0m\n    Open: http://%s%s\n    API task: %s (Task Scheduler; restart: schtasks /End /TN %s then /Run)\n    Logs: %s\n' "${HOST_HEADER:-localhost}" "$( [ "$HTTP_PORT" = 80 ] && echo "" || echo ":$HTTP_PORT" )" "$SERVICE" "$SERVICE" "$LOG_DIR"
