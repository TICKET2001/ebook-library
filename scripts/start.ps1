$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot

function Read-DotEnv {
  $values = @{}
  $path = Join-Path $projectRoot ".env"
  if (-not (Test-Path -LiteralPath $path)) { return $values }
  foreach ($line in Get-Content -LiteralPath $path) {
    if ($line -match "^\s*#" -or $line -notmatch "=") { continue }
    $parts = $line -split "=", 2
    $key = $parts[0].Trim()
    $value = $parts[1].Trim().Trim("'").Trim('"')
    $values[$key] = $value
  }
  return $values
}

function Get-AppPort($config) {
  if ($config.PORT -match "^\d+$") { return [int]$config.PORT }
  return 3000
}

function Test-AppHealth([int]$port) {
  try {
    $health = Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/health" -TimeoutSec 2
    return $health.status -eq "ok"
  } catch {
    return $false
  }
}

$config = Read-DotEnv
$port = Get-AppPort $config
$pidFile = Join-Path $projectRoot ".runtime\backend.pid.json"

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host "未找到 Node.js，请先运行 setup.bat 或安装 Node.js 20+。" -ForegroundColor Red
  exit 1
}
$nodeMajor = [int]((& node -p "process.versions.node").Split(".")[0])
if ($nodeMajor -lt 20) {
  Write-Host "当前 Node.js 版本过低，需要 Node.js 20 或更高版本。" -ForegroundColor Red
  exit 1
}

if (-not (Test-Path -LiteralPath (Join-Path $projectRoot ".env"))) {
  Write-Host "缺少 .env 配置文件，请先运行 setup.bat。" -ForegroundColor Red
  exit 1
}
if (-not (Test-Path -LiteralPath (Join-Path $projectRoot "backend\node_modules"))) {
  Write-Host "缺少后端依赖，请先运行 setup.bat。" -ForegroundColor Red
  exit 1
}

if (Test-Path -LiteralPath $pidFile) {
  try {
    $saved = Get-Content -Raw -LiteralPath $pidFile | ConvertFrom-Json
    $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($saved.pid)" -ErrorAction SilentlyContinue
    if ($process -and $process.CommandLine -match "backend[\\/]server\.js") {
      if (Test-AppHealth $port) {
        Write-Host "Folio 已在运行，正在打开浏览器。" -ForegroundColor Green
        Start-Process "http://localhost:$port"
        exit 0
      }
    }
  } catch {
    # Treat an invalid PID file as a stale runtime file.
  }
}

$occupied = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if ($occupied) {
  $owner = Get-CimInstance Win32_Process -Filter "ProcessId = $($occupied[0].OwningProcess)" -ErrorAction SilentlyContinue
  if ($owner -and $owner.CommandLine -match "backend[\\/]server\.js") {
    if (Test-AppHealth $port) {
      Write-Host "Folio 已在运行，正在打开浏览器。" -ForegroundColor Green
      Start-Process "http://localhost:$port"
      exit 0
    }
  }
  Write-Host "端口 $port 已被其他程序占用（PID $($occupied[0].OwningProcess)）。" -ForegroundColor Red
  exit 1
}

Write-Host "==> 检查 MySQL 连接" -ForegroundColor Cyan
Push-Location -LiteralPath (Join-Path $projectRoot "backend")
try {
  & node "scripts\ping-db.js" | Out-Null
  $dbReady = ($LASTEXITCODE -eq 0)
} catch {
  $dbReady = $false
} finally {
  Pop-Location
}

if (-not $dbReady) {
  $serviceName = $config.DB_SERVICE
  if (-not $serviceName) { $serviceName = "MySQL80" }
  $service = Get-Service -Name $serviceName -ErrorAction SilentlyContinue
  if (-not $service) {
    Write-Host "数据库连接失败，且找不到 MySQL 服务 $serviceName。" -ForegroundColor Red
    Write-Host "请检查 .env 配置或重新运行 setup.bat。"
    exit 1
  }
  if ($service.Status -ne "Running") {
    Write-Host "正在启动 MySQL 服务 $serviceName..."
    try {
      Start-Service -Name $serviceName
    } catch {
      Write-Host "MySQL 服务启动失败。请以管理员权限运行，或手动启动该服务。" -ForegroundColor Red
      exit 1
    }
  }
  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    Start-Sleep -Seconds 1
    Push-Location -LiteralPath (Join-Path $projectRoot "backend")
    try {
      & node "scripts\ping-db.js" | Out-Null
      $dbReady = ($LASTEXITCODE -eq 0)
    } catch {
      $dbReady = $false
    } finally {
      Pop-Location
    }
    if ($dbReady) { break }
  }
}

if (-not $dbReady) {
  Write-Host "数据库仍未连接成功，网站不会启动。请检查 MySQL 服务与 .env 配置。" -ForegroundColor Red
  exit 1
}
Write-Host "数据库连接正常。" -ForegroundColor Green

Write-Host "==> 启动后端与前端服务" -ForegroundColor Cyan
$logDirectory = Join-Path $projectRoot "logs"
$runtimeDirectory = Join-Path $projectRoot ".runtime"
New-Item -ItemType Directory -Path $logDirectory -Force | Out-Null
New-Item -ItemType Directory -Path $runtimeDirectory -Force | Out-Null
$stdout = Join-Path $logDirectory "backend.out.log"
$stderr = Join-Path $logDirectory "backend.err.log"
$stdin = Join-Path $runtimeDirectory "backend.stdin"
New-Item -ItemType File -Path $stdin -Force | Out-Null

$process = Start-Process `
  -FilePath "node" `
  -ArgumentList ('"{0}"' -f (Join-Path $projectRoot "backend\server.js")) `
  -WorkingDirectory (Join-Path $projectRoot "backend") `
  -WindowStyle Hidden `
  -RedirectStandardOutput $stdout `
  -RedirectStandardError $stderr `
  -RedirectStandardInput $stdin `
  -PassThru

@{
  pid = $process.Id
  port = $port
  startedAt = (Get-Date).ToString("o")
  projectRoot = $projectRoot
} | ConvertTo-Json | Set-Content -LiteralPath $pidFile -Encoding UTF8

Write-Host "正在等待网站服务就绪..."
$ready = $false
for ($attempt = 0; $attempt -lt 45; $attempt++) {
  Start-Sleep -Seconds 1
  if (Test-AppHealth $port) {
    $ready = $true
    break
  }
}

if (-not $ready) {
  $running = Get-Process -Id $process.Id -ErrorAction SilentlyContinue
  if ($running) { Stop-Process -Id $process.Id -Force }
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
  Write-Host "网站启动失败。" -ForegroundColor Red
  if (Test-Path -LiteralPath $stderr) {
    Write-Host "最近的后端错误：" -ForegroundColor Yellow
    Get-Content -LiteralPath $stderr -Tail 20
  }
  exit 1
}

Write-Host "网站已启动：http://localhost:$port" -ForegroundColor Green
Start-Process "http://localhost:$port"
exit 0
