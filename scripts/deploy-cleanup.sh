#!/usr/bin/env bash
# Post-build cleanup: remove build-time-only dependencies to stay under
# Replit's 8 GiB deployment image size limit.
#
# Without cleanup the Repl layer contains:
#   node_modules/.pnpm           ~1.2 GB  (pnpm virtual store — ALL workspace deps)
#   .local/share/pnpm/store/v10  ~1.6 GB  (pnpm content-addressable cache)
#   per-artifact node_modules    ~  60 MB  (symlinks + metadata)
#   source + built dist          ~ 300 MB
#   Total Repl layer             ~3.2 GB  → too large when combined with Nix layer
#
# After cleanup:
#   artifacts/api-server/node_modules  ~150 MB  (standalone real deps, no symlinks)
#   source + built dist                ~300 MB
#   Total Repl layer                   ~450 MB  → well under budget
#
# Strategy: pnpm deploy creates a real (non-symlinked) node_modules bundle for
# api-server with only its production deps (handles @workspace/* deps correctly).
# Then we delete the virtual store and content-addressable cache entirely.
# No TTY interaction needed — pnpm deploy is a clean install, not a removal.
#
# This script is chained to pdf-assistant's production build (the last artifact
# to build). It guards against running before other static artifacts are done.

set -e
export CI=true
cd "$(dirname "$0")/.."

echo "=== deploy-cleanup: checking static artifact build status ==="
ALL_STATIC_BUILT=true
for dir in \
    "artifacts/pdf-assistant/dist/public" \
    "artifacts/noversa-latex/dist/public" \
    "artifacts/clarity-frontend/dist/public"; do
    if [ ! -d "$dir" ]; then
        echo "  SKIP: $dir not found — static build may still be in progress"
        ALL_STATIC_BUILT=false
    fi
done

if [ "$ALL_STATIC_BUILT" = "true" ]; then
    echo "=== deploy-cleanup: creating standalone api-server production bundle ==="
    # pnpm deploy copies production deps as real files (no symlinks into virtual store).
    # It correctly handles @workspace/* deps (bundles lib/db, lib/api-zod, etc.).
    # No TTY issue — this is a copy operation, not a removal.
    CI=true pnpm --filter @workspace/api-server deploy --legacy --prod /tmp/api-standalone
    echo "Standalone node_modules size: $(du -sh /tmp/api-standalone/node_modules 2>/dev/null | cut -f1 || echo 'unknown')"

    echo "=== deploy-cleanup: removing workspace virtual store (~1.2 GB) ==="
    rm -rf node_modules

    echo "=== deploy-cleanup: removing pnpm content-addressable store (~1.6 GB) ==="
    # Store is at workspace/.local/share/pnpm/store/v10 — not needed at runtime
    rm -rf .local/share/pnpm

    echo "=== deploy-cleanup: removing per-artifact and lib node_modules ==="
    # Static frontends: only dist/public/ needed at runtime
    rm -rf artifacts/pdf-assistant/node_modules
    rm -rf artifacts/noversa-latex/node_modules
    rm -rf artifacts/clarity-frontend/node_modules
    rm -rf artifacts/mockup-sandbox/node_modules
    # Mobile: server/serve.js uses only Node.js built-ins — zero npm deps at runtime
    rm -rf artifacts/noversa-mobile/node_modules
    # clarity-backend: Python only — pip installs from requirements.txt at startup
    # Lib packages: dist/ already compiled, build tools not needed at runtime
    rm -rf lib/api-spec/node_modules
    rm -rf lib/api-client-react/node_modules
    rm -rf lib/api-zod/node_modules
    rm -rf lib/db/node_modules
    rm -rf lib/integrations/node_modules 2>/dev/null || true
    rm -rf lib/integrations-openai-ai-server/node_modules
    rm -rf lib/integrations-openai-ai-react/node_modules
    rm -rf scripts/node_modules

    echo "=== deploy-cleanup: installing standalone api-server node_modules ==="
    # Node.js resolution from artifacts/api-server/dist/index.mjs walks up to
    # artifacts/api-server/node_modules/ before reaching the (now deleted) root.
    # IMPORTANT: delete any pre-existing node_modules first — if the destination
    # directory already exists, cp -r copies SOURCE *into* DEST (one level deeper),
    # creating node_modules/node_modules/ which Node.js never resolves.
    rm -rf artifacts/api-server/node_modules
    mkdir -p artifacts/api-server
    cp -r /tmp/api-standalone/node_modules artifacts/api-server/node_modules
    rm -rf /tmp/api-standalone

    echo "api-server/node_modules size: $(du -sh artifacts/api-server/node_modules 2>/dev/null | cut -f1 || echo 'unknown')"
else
    echo "=== deploy-cleanup: static builds incomplete — skipping heavy cleanup ==="
fi

echo "=== deploy-cleanup: done ==="
