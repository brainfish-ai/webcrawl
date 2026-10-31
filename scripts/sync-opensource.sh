#!/usr/bin/env bash
set -euo pipefail

# Syncs ONLY the core engine + open-source packages (packages/client, packages/mcp, packages/cli)
# to the public repository (git@github.com:brainfish-ai/webcrawl-anything.git), stripping all
# private SaaS files (app/, api/, src/billing/, src/auth/, src/db/, src/mcp-oauth/, workflows/, vercel.json).
#
# Usage:
#   npm run sync:opensource                  # Incremental sync commit to brainfish-ai/webcrawl-anything
#   npm run sync:opensource -- --clean-init  # Rewrite public repo history as clean atomic engine-only commits

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PUBLIC_REMOTE="${WEBCRAWL_PUBLIC_REMOTE:-git@github.com:brainfish-ai/webcrawl-anything.git}"
WORK_DIR="$(mktemp -d /tmp/webcrawl-opensource.XXXXXX)"
trap 'rm -rf "$WORK_DIR"' EXIT

MODE="incremental"
if [[ "${1:-}" == "--clean-init" ]]; then
  MODE="clean-init"
fi

VERSION="$(node -p "require('$ROOT_DIR/package.json').version")"

populate_engine_tree() {
  local dest="$1"

  # Clean existing tracked files in dest (except .git)
  find "$dest" -mindepth 1 -maxdepth 1 ! -name '.git' -exec rm -rf {} +

  mkdir -p "$dest/.github/workflows" "$dest/scripts" "$dest/src/__tests__" "$dest/packages"

  cp -R "$ROOT_DIR/.github/workflows/"* "$dest/.github/workflows/"
  cp "$ROOT_DIR/.gitignore" "$dest/.gitignore"
  cp "$ROOT_DIR/CONTRIBUTING.md" "$dest/CONTRIBUTING.md"
  cp "$ROOT_DIR/LICENSE" "$dest/LICENSE"
  cp "$ROOT_DIR/README.md" "$dest/README.md"
  cp "$ROOT_DIR/tsconfig.packages.json" "$dest/tsconfig.packages.json"
  cp "$ROOT_DIR/scripts/release.sh" "$dest/scripts/release.sh"
  chmod +x "$dest/scripts/release.sh"

  # Copy packages (excluding dist and node_modules)
  for pkg in client mcp cli; do
    mkdir -p "$dest/packages/$pkg"
    rsync -a --exclude 'dist' --exclude 'node_modules' "$ROOT_DIR/packages/$pkg/" "$dest/packages/$pkg/"
  done

  # Copy core engine directories
  for dir in engine search parse extract ranker targets interact; do
    cp -R "$ROOT_DIR/src/$dir" "$dest/src/$dir"
  done

  # Copy standalone engine entrypoints
  for file in engine.ts search.ts ranker.ts targets.ts local-engine.ts sandbox.ts image-url.ts benchmark.ts benchmark-search.ts timing-probe.ts; do
    if [[ -f "$ROOT_DIR/src/$file" ]]; then
      cp "$ROOT_DIR/src/$file" "$dest/src/$file"
    fi
  done

  # Copy pure engine tests & fixtures (no billing, auth, db, oauth, or SaaS demo tests)
  if [[ -d "$ROOT_DIR/src/__tests__/fixtures" ]]; then
    cp -R "$ROOT_DIR/src/__tests__/fixtures" "$dest/src/__tests__/fixtures"
  fi
  for test_file in \
    crawl-policy.test.ts \
    cve-cache.test.ts \
    dedupe-key.test.ts \
    hotels.test.ts \
    markdown-options.test.ts \
    path-scope.test.ts \
    real-estate.test.ts \
    safe-url.test.ts \
    stealth.test.ts \
    targets.test.ts \
    youtube.test.ts; do
    if [[ -f "$ROOT_DIR/src/__tests__/$test_file" ]]; then
      cp "$ROOT_DIR/src/__tests__/$test_file" "$dest/src/__tests__/$test_file"
    fi
  done

  # Write clean standalone tsconfig.json (no Next.js or Vercel workflow plugins)
  cat > "$dest/tsconfig.json" <<'EOF'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": [
      "ES2022",
      "DOM",
      "DOM.Iterable"
    ],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "baseUrl": ".",
    "paths": {
      "@webcrawl/client": ["packages/client/src/index.ts"],
      "@webcrawl/mcp": ["packages/mcp/src/index.ts"]
    }
  },
  "include": [
    "src/**/*.ts"
  ],
  "exclude": [
    "node_modules"
  ]
}
EOF

  # Write clean engine-only package.json (no Next.js, React, Stripe, Postgres, Nodemailer, or Vercel SDKs)
  WEBCRAWL_SYNC_VERSION="$VERSION" node -e '
    const fs = require("fs");
    const v = process.env.WEBCRAWL_SYNC_VERSION;
    const pkg = {
      name: "webcrawl-anything",
      version: v,
      private: true,
      description: "Webcrawl Anything — Open-source search, universal document parser, and crawl engine for AI agents (CLI, SDK, and MCP server)",
      type: "module",
      repository: {
        type: "git",
        url: "git+https://github.com/brainfish-ai/webcrawl-anything.git"
      },
      homepage: "https://webcrawl.app",
      license: "MIT",
      scripts: {
        build: "npm run build:packages",
        benchmark: "tsx src/benchmark.ts",
        typecheck: "tsc --noEmit",
        test: "node --import tsx --test src/__tests__/real-estate.test.ts src/__tests__/dedupe-key.test.ts src/__tests__/hotels.test.ts src/__tests__/stealth.test.ts src/__tests__/safe-url.test.ts src/__tests__/markdown-options.test.ts src/__tests__/crawl-policy.test.ts src/__tests__/path-scope.test.ts src/__tests__/youtube.test.ts src/__tests__/cve-cache.test.ts src/__tests__/targets.test.ts && npm run test:packages",
        "test:packages": "npm test --workspaces --if-present",
        "build:packages": "npm run build --workspaces --if-present",
        release: "bash scripts/release.sh",
        "release:packages": "bash scripts/release.sh none --no-push"
      },
      dependencies: {
        "@ai-sdk/gateway": "^4.0.123",
        "@firecrawl/pdf-inspector": "^1.25.2",
        "@modelcontextprotocol/sdk": "^1.32.2",
        "@vercel/sandbox": "^1.0.0",
        "@webcrawl/client": "^" + v,
        "@webcrawl/mcp": "^" + v,
        ai: "^7.0.150",
        impit: "^0.14.7",
        mammoth: "^1.13.0",
        officeparser: "^8.2.0"
      },
      devDependencies: {
        "@types/node": "^22.0.0",
        exceljs: "^4.4.0",
        tsx: "^4.19.0",
        typescript: "^5.7.0"
      },
      workspaces: [
        "packages/*"
      ]
    };
    fs.writeFileSync(process.argv[1], JSON.stringify(pkg, null, 2) + "\n");
  ' "$dest/package.json"
}

if [[ "$MODE" == "clean-init" ]]; then
  echo "Building clean engine-only commit history in $WORK_DIR..."
  cd "$WORK_DIR"
  git init -b main
  git remote add origin "$PUBLIC_REMOTE"

  populate_engine_tree "$WORK_DIR"

  echo "Generating clean engine-only package-lock.json..."
  npm install --package-lock-only --ignore-scripts --no-audit --no-fund

  # Commit 1: Core engine (crawl, stealth, search, parse, extract, ranker)
  git add .gitignore LICENSE tsconfig.json tsconfig.packages.json package.json package-lock.json \
    src/engine src/engine.ts src/search src/search.ts src/parse src/extract src/ranker src/ranker.ts \
    src/interact src/sandbox.ts src/image-url.ts src/benchmark.ts src/benchmark-search.ts src/timing-probe.ts
  git commit -m "feat(engine): open-source core crawl, stealth, multi-engine search, and document parser"

  # Commit 2: Target registry & local in-process engine
  git add src/targets src/targets.ts src/local-engine.ts src/__tests__
  git commit -m "feat(targets): add 14-target capability registry and zero-key local engine backend"

  # Commit 3: Client SDK, MCP server, and CLI packages
  git add packages/client packages/mcp packages/cli
  git commit -m "feat(packages): add @webcrawl/client SDK, @webcrawl/mcp server, and webcrawl CLI (v${VERSION})"

  # Commit 4: REA-style README, CONTRIBUTING, and CI/CD release pipeline
  git add README.md CONTRIBUTING.md .github scripts/release.sh
  git commit -m "docs & ci: add target-matrix README, CONTRIBUTING guide, and automated npm release pipeline"

  git tag -f "v${VERSION}"
  echo "Force-pushing clean engine-only history and tag v${VERSION} to $PUBLIC_REMOTE..."
  git push --force origin main
  git push --force origin "refs/tags/v${VERSION}"
else
  echo "Cloning $PUBLIC_REMOTE into $WORK_DIR..."
  git clone --depth 1 "$PUBLIC_REMOTE" "$WORK_DIR"
  cd "$WORK_DIR"

  populate_engine_tree "$WORK_DIR"
  npm install --package-lock-only --ignore-scripts --no-audit --no-fund

  if [[ -z "$(git status --porcelain)" ]]; then
    echo "Public repo is already up to date with core engine v${VERSION}."
    exit 0
  fi

  git add -A
  git commit -m "chore(sync): sync core engine and packages v${VERSION}"
  git push origin main
fi

echo "Done! Public engine repo synced at v${VERSION}."
