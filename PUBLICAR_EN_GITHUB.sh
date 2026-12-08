#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
REPO_URL="${1:-}"
if [[ ! "$REPO_URL" =~ ^https://github\.com/[^/]+/[^/]+(\.git)?$ ]]; then echo "Uso: bash PUBLICAR_EN_GITHUB.sh https://github.com/usuario/bien-amargos-ecommerce.git"; exit 1; fi
if [ -d .git ]; then echo "Ya existe .git, no se sobreescribe"; exit 1; fi
if find . -maxdepth 1 -name '.env*' ! -name '.env.example' | grep -q .; then echo 'ERROR: .env real encontrado'; exit 1; fi
git init -b main
git add -A
if git ls-files | grep -Eq '(^|/)(uploads|node_modules|dist|dist-server)/|(^|/)\.env($|\.)' ; then echo 'ERROR: archivo privado en staging'; exit 1; fi
git commit -m 'chore: importar Bien Amargos V4.1 para staging'
git remote add origin "$REPO_URL"
git push -u origin main
git switch -c develop
git push -u origin develop
echo 'LISTO. NO conectar producción hasta tener backups y staging validado.'
