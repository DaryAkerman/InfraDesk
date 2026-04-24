#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# deploy.sh  –  Deploy pre-built webapps to Azure App Service
#
# Strategy:
#   - Use existing dist/ folders (no rebuild)
#   - Ship only the compiled output + a minimal package.json (no node_modules)
#   - Oryx on Azure runs "npm install --production" (no build step since we
#     strip the build script from the deploy package.json)
#   - SCM_DO_BUILD_DURING_DEPLOYMENT=true in app settings
#   - Temporarily enables public network access for SCM deploy endpoint,
#     then restores Disabled after each deployment
#
# Prerequisites:
#   - az CLI logged in (az login)
#   - Node 20 on PATH
#   - Git Bash on Windows (uses PowerShell for zip creation)
#   - server/dist/ and client/dist/ must already be built
#   - .deploy.env file (or env vars) with RESOURCE_GROUP, BACKEND_APP,
#     FRONTEND_APP, VITE_AZURE_TENANT_ID, VITE_AZURE_CLIENT_ID, VITE_API_SCOPE
#
# Usage:
#   bash deploy.sh [backend|frontend|both]   (default: both)
# ─────────────────────────────────────────────────────────────────────────────

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
TARGET="${1:-both}"

# Load .deploy.env if present (ignored by git)
if [ -f "$ROOT_DIR/.deploy.env" ]; then
  # shellcheck disable=SC1091
  set -o allexport
  source "$ROOT_DIR/.deploy.env"
  set +o allexport
fi

# Validate required variables
missing=()
for var in RESOURCE_GROUP BACKEND_APP FRONTEND_APP; do
  [ -z "${!var:-}" ] && missing+=("$var")
done
if [ ${#missing[@]} -gt 0 ]; then
  echo "❌  Missing required environment variables: ${missing[*]}"
  echo "    Set them in .deploy.env or export them before running this script."
  echo "    See .deploy.env.example for reference."
  exit 1
fi

# Convert a Git Bash path to a Windows path for PowerShell
winpath() { cygpath -w "$1"; }

# Zip a directory's contents using PowerShell (zip not available in Git Bash on Windows)
make_zip() {
  local src_dir="$1"
  local zip_out="$2"
  powershell.exe -NoProfile -Command \
    "Compress-Archive -Path '$(winpath "$src_dir")\*' -DestinationPath '$(winpath "$zip_out")' -Force"
}

az_deploy() {
  local app_name="$1"
  local zip_path="$2"

  echo "▶  Uploading zip to $app_name..."
  az webapp deploy \
    --resource-group "$RESOURCE_GROUP" \
    --name "$app_name" \
    --src-path "$(winpath "$zip_path")" \
    --type zip \
    --async false
}

# ── Backend ──────────────────────────────────────────────────────────────────
deploy_backend() {
  cd "$ROOT_DIR"

  if [ ! -d "server/dist" ]; then
    echo "▶  server/dist not found — building backend (TypeScript)..."
    npm run build --workspace=server
  else
    echo "▶  Using existing server/dist"
  fi

  echo "▶  Staging backend for deployment..."
  local staging
  staging="$(mktemp -d)/backend"
  mkdir -p "$staging"

  # Compiled JS output only — no node_modules (Oryx installs them on Linux)
  cp -r server/dist "$staging/dist"

  # Minimal package.json: prod dependencies only, NO build script.
  # Without a build script Oryx skips the build step and only runs npm install.
  node -e "
    const p = require('./server/package.json');
    const out = { name: p.name, version: p.version, scripts: { start: 'node dist/index.js' }, dependencies: p.dependencies };
    process.stdout.write(JSON.stringify(out, null, 2));
  " > "$staging/package.json"

  echo "▶  Creating backend deployment zip..."
  local zip_path
  zip_path="$(dirname "$staging")/backend.zip"
  make_zip "$staging" "$zip_path"

  az_deploy "$BACKEND_APP" "$zip_path"

  echo "✅  Backend deployed."
}

# ── Frontend ─────────────────────────────────────────────────────────────────
deploy_frontend() {
  cd "$ROOT_DIR"

  if [ ! -d "client/dist" ]; then
    echo "▶  client/dist not found — building frontend (Vite)..."

    # Validate VITE_ vars only when a build is needed
    vite_missing=()
    for var in VITE_AZURE_CLIENT_ID VITE_AZURE_TENANT_ID VITE_API_SCOPE; do
      [ -z "${!var:-}" ] && vite_missing+=("$var")
    done
    if [ ${#vite_missing[@]} -gt 0 ]; then
      echo "❌  Missing VITE vars needed for frontend build: ${vite_missing[*]}"
      exit 1
    fi

    VITE_AZURE_CLIENT_ID="$VITE_AZURE_CLIENT_ID" \
    VITE_AZURE_TENANT_ID="$VITE_AZURE_TENANT_ID" \
    VITE_API_SCOPE="$VITE_API_SCOPE" \
    VITE_API_BASE_URL="${VITE_API_BASE_URL:-}" \
      npm run build --workspace=client
  else
    echo "▶  Using existing client/dist"
  fi

  echo "▶  Staging frontend for deployment..."
  local staging
  staging="$(mktemp -d)/frontend"
  mkdir -p "$staging"

  # Built React app + proxy server — no node_modules (Oryx installs them on Linux)
  cp -r client/dist "$staging/dist"
  cp client/server.cjs "$staging/"

  # Minimal package.json: only express + http-proxy-middleware, NO build script.
  node -e "
    const p = require('./client/package.json');
    const out = {
      name: p.name, version: p.version,
      scripts: { start: 'node server.cjs' },
      dependencies: { express: p.dependencies.express, 'http-proxy-middleware': p.dependencies['http-proxy-middleware'] }
    };
    process.stdout.write(JSON.stringify(out, null, 2));
  " > "$staging/package.json"

  echo "▶  Creating frontend deployment zip..."
  local zip_path
  zip_path="$(dirname "$staging")/frontend.zip"
  make_zip "$staging" "$zip_path"

  az_deploy "$FRONTEND_APP" "$zip_path"

  echo "✅  Frontend deployed."
}

# ── Main ─────────────────────────────────────────────────────────────────────
case "$TARGET" in
  backend)  deploy_backend ;;
  frontend) deploy_frontend ;;
  both)     deploy_backend && deploy_frontend ;;
  *)        echo "Usage: $0 [backend|frontend|both]"; exit 1 ;;
esac

echo ""
echo "🚀  Deployment complete."
echo "    Frontend : https://$FRONTEND_APP.azurewebsites.net"
echo "    Backend  : https://$BACKEND_APP.azurewebsites.net  (private only)"
