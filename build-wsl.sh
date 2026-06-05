#!/usr/bin/env bash
set -e
SRC="/mnt/c/Users/sanat/customer support bot"
DEST="$HOME/squilly"
echo "DEST=$DEST"
mkdir -p "$DEST"
# sync source (keep node_modules + .vercel cache across runs)
rm -rf "$DEST/app" "$DEST/components" "$DEST/lib" "$DEST/public" "$DEST/.vercel" "$DEST/.next"
cp "$SRC"/package.json "$SRC"/package-lock.json "$SRC"/next.config.ts "$SRC"/tsconfig.json "$SRC"/next-env.d.ts "$SRC"/postcss.config.mjs "$SRC"/eslint.config.mjs "$SRC"/middleware.ts "$DEST"/
cp -r "$SRC"/app "$SRC"/components "$SRC"/lib "$SRC"/public "$DEST"/
cd "$DEST"
if [ ! -d node_modules ]; then echo "=== npm ci ==="; npm ci; else echo "=== node_modules cached ==="; fi
echo "=== next-on-pages ==="
npx --yes @cloudflare/next-on-pages
echo "=== output listing ==="
ls -la .vercel/output/static/ | head -40
if [ -e .vercel/output/static/_worker.js ]; then echo "WORKER_PRESENT"; else echo "NO_WORKER"; fi
rm -rf "$SRC/.worker-output"
cp -r .vercel/output/static "$SRC/.worker-output"
echo "COPIED_TO_MNT"
echo "WSL_BUILD_DONE"
