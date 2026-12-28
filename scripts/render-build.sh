#!/usr/bin/env sh
# Render build — works in monorepo (channels/metcash26) and flat deploy repo (metcash26-app root).
set -e

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

channel_dir() {
  name="$1"
  if [ -d "$ROOT/$name" ]; then
    echo "$ROOT/$name"
  elif [ -d "$ROOT/../$name" ]; then
    echo "$ROOT/../$name"
  else
    echo ""
  fi
}

WW26="$(channel_dir ww26)"
TTHG27="$(channel_dir tthg27)"
IHG27="$(channel_dir ihg27)"

GIT_COMMIT="${RENDER_GIT_COMMIT:-$(git rev-parse --short HEAD 2>/dev/null || echo dev)}"
export GIT_COMMIT

echo "render-build root=$ROOT"
echo "ww26=${WW26:-skip} tthg27=${TTHG27:-skip} ihg27=${IHG27:-skip}"

npm --prefix backend install --include=dev
npm --prefix frontend install --include=dev
REACT_APP_GIT_COMMIT="$GIT_COMMIT" CI= DISABLE_ESLINT_PLUGIN=true npm --prefix frontend run build

if [ -n "$WW26" ] && [ -f "$WW26/frontend/package.json" ]; then
  npm --prefix "$WW26/backend" install
  npm --prefix "$WW26/frontend" install --include=dev
  REACT_APP_GIT_COMMIT="$GIT_COMMIT" CI= DISABLE_ESLINT_PLUGIN=true npm --prefix "$WW26/frontend" run build
else
  echo "Skipping ww26 frontend build"
fi

if [ -n "$TTHG27" ] && [ -f "$TTHG27/ipad/frontend/package.json" ]; then
  npm --prefix "$TTHG27/backend" install
  npm --prefix "$TTHG27/ipad/frontend" install --include=dev
  REACT_APP_GIT_COMMIT="$GIT_COMMIT" CI= DISABLE_ESLINT_PLUGIN=true npm --prefix "$TTHG27/ipad/frontend" run build
else
  echo "Skipping tthg27 iPad build"
fi

if [ -n "$IHG27" ] && [ -f "$IHG27/frontend/package.json" ]; then
  npm --prefix "$IHG27/backend" install
  npm --prefix "$IHG27/frontend" install --include=dev
  CI= DISABLE_ESLINT_PLUGIN=true npm --prefix "$IHG27/frontend" run build
else
  echo "Skipping ihg27 build"
fi

echo "render-build done"