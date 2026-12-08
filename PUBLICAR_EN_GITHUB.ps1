param(
    [Parameter(Mandatory=$true)]
    [string]$RepoUrl
)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
if (-not (Get-Command git -ErrorAction SilentlyContinue)) { throw 'Instalá Git antes de ejecutar este script.' }
if (Test-Path '.git') { throw 'Ya hay un repositorio Git aquí. No vuelvas a inicializarlo.' }
if ($RepoUrl -notmatch '^https://github\.com/[^/]+/[^/]+(?:\.git)?$') { throw 'Usá la URL HTTPS de tu repositorio privado de GitHub.' }
if (Get-ChildItem -Force -File -Filter '.env*' | Where-Object { $_.Name -ne '.env.example' }) { throw 'Encontré un archivo .env real. Quitalo del directorio antes de seguir.' }
git init -b main
if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar Git.' }
git add -A
$tracked=(git ls-files)
if ($tracked | Where-Object { $_ -match '(^|/)(uploads|node_modules|dist|dist-server)/|(^|/)\.env(?!\.example$)' }) { throw 'ERROR: Archivos privados detectados en el commit. Revisá .gitignore.' }
Write-Host ('Archivos preparados: '+ $tracked.Count)
git commit -m 'chore: importar Bien Amargos V4.1 para staging'
if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el commit. Configurá git user.name/user.email.' }
git remote add origin $RepoUrl
git push -u origin main
if ($LASTEXITCODE -ne 0) { throw 'Falló push main. Verificá permisos de GitHub y autenticación.' }
git switch -c develop
git push -u origin develop
if ($LASTEXITCODE -ne 0) { throw 'Falló push develop.' }
Write-Host 'Listo. El repositorio tiene main y develop. NO conectes producción hasta probar staging y respaldar uploads/MySQL.'
