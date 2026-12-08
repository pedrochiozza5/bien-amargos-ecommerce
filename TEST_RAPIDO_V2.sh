#!/usr/bin/env bash
set -euo pipefail
npm ci
npm run typecheck:web
npm run test
npm run build
npm run test:e2e
