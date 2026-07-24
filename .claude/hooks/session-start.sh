#!/bin/bash
# SessionStart hook for Claude Code on the web.
#
# Installs the local dev tooling (pre-commit) and warms the project dependencies
# (root pnpm docs tooling + workspace) so that lint / test commands work in
# remote sessions. Local machines manage their own tools, so this is a no-op
# outside the remote environment.
#
# Host tools are installed with `uv tool` (PyPI: pre-commit) rather than piping
# remote install scripts into a shell. uv is assumed present in the remote
# environment; if it is absent the host-tool step is skipped (not fatal).
#
# Idempotent and non-interactive. Dependency steps log failures instead of aborting,
# so a restricted network policy degrades gracefully instead of blocking the session.
set -euo pipefail

# Remote (Claude Code on the web) only.
if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

log() { echo "[session-start] $*"; }

export PATH="$HOME/.local/bin:$PATH"

# --- Host CLI tools (pre-commit) via uv, no curl|bash ---
if command -v uv >/dev/null 2>&1; then
  if ! command -v pre-commit >/dev/null 2>&1; then
    log "installing pre-commit"
    uv tool install pre-commit || log "pre-commit install failed (offline?)"
  fi
else
  log "uv not found; skipping host tools (install uv to enable pre-commit)"
fi

# Persist PATH for the rest of the session.
if [ -n "${CLAUDE_ENV_FILE:-}" ]; then
  echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$CLAUDE_ENV_FILE"
fi

# --- Root JS deps (docs tooling; workspace also pulls apps/packages once scaffolded) ---
# Frozen install only: never fall back to a mutating `pnpm install`, which would
# rewrite pnpm-lock.yaml during SessionStart (hiding the frozen-lockfile failure
# CI would catch and leaving unrelated generated diffs before the agent starts).
if [ -f package.json ] && command -v pnpm >/dev/null 2>&1; then
  log "pnpm install --frozen-lockfile (docs tooling + workspace)"
  pnpm install --frozen-lockfile \
    || log "pnpm install (frozen) failed; run 'pnpm install' manually to sync pnpm-lock.yaml"
fi

log "done"
