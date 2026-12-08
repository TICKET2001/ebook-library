param(
  [switch]$NonInteractive,
  [string]$MySqlHost = "",
  [string]$MySqlPort = "",
  [string]$MySqlUser = "",
  [string]$MysqlServiceName = ""
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $projectRoot

function Write-Step([string]$message) {
  Write-Host ""
  Write-Host "==> $message" -ForegroundColor Cyan
}

function Fail([string]$message) {
  Write-Host ""
  Write-Host "安装未完成：$message" -ForegroundColor Red
  exit 1
}

Write-Host "Folio 私人书房 - 首次安装" -ForegroundColor Green
Write-Host "项目目录：$projectRoot"

Write-Step "检查 Node.js"
$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Fail "未找到 Node.js。请安装 Node.js 20 或更高版本：https://nodejs.org/"
}
$nodeVersion = (& node -p "process.versions.node").Trim()
$nodeMajor = [int]($nodeVersion.Split(".")[0])
if ($nodeMajor -lt 20) {
  Fail "当前 Node.js 版本为 $nodeVersion，需要 20 或更高版本。"
}
Write-Host "Node.js $nodeVersion"

$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $npm) {
  Fail "未找到 npm，请重新安装 Node.js 并确保 npm 已加入 PATH。"
}

Write-Step "检查 MySQL"
$mysql = Get-Command mysql -ErrorAction SilentlyContinue
if (-not $mysql) {
  Fail "未找到 mysql 客户端。请安装 MySQL 8，并将 MySQL bin 目录加入 PATH。"
}
$mysqlService = Get-Service -Name "MySQL80" -ErrorAction SilentlyContinue
if (-not $mysqlService) {
  $candidate = Get-Service | Where-Object {
    $_.Name -match "mysql|maria" -or $_.DisplayName -match "mysql|maria"
  } | Select-Object -First 1
  $mysqlService = $candidate
}
if (-not $mysqlService) {
  Fail "未找到 MySQL 服务。请先安装并启动 MySQL 8。"
}
if ($mysqlService.Status -ne "Running") {
  Write-Host "MySQL 服务当前未运行，正在启动 $($mysqlService.Name)..."
  try {
    Start-Service -Name $mysqlService.Name
  } catch {
    Fail "无法启动 MySQL 服务 $($mysqlService.Name)。请以管理员权限启动后重试。"
  }
}
Write-Host "MySQL 服务：$($mysqlService.Name)（$($mysqlService.Status)）"

$envPath = Join-Path $projectRoot ".env"
if (-not (Test-Path -LiteralPath $envPath)) {
  Write-Step "配置数据库连接"
  if ($NonInteractive) {
    if (-not $env:DB_PASSWORD) {
      Fail "非交互安装需要预先设置 DB_PASSWORD 环境变量。"
    }
    $dbHost = if ($MySqlHost) { $MySqlHost } else { "127.0.0.1" }
    $dbPort = if ($MySqlPort) { $MySqlPort } else { "3306" }
    $dbUser = if ($MySqlUser) { $MySqlUser } else { "root" }
    $dbService = if ($MysqlServiceName) { $MysqlServiceName } else { $mysqlService.Name }
  } else {
    $dbHost = Read-Host "MySQL 主机 [127.0.0.1]"
    if (-not $dbHost) { $dbHost = "127.0.0.1" }
    $dbPort = Read-Host "MySQL 端口 [3306]"
    if (-not $dbPort) { $dbPort = "3306" }
    $dbUser = Read-Host "MySQL 用户名 [root]"
    if (-not $dbUser) { $dbUser = "root" }
    $securePassword = Read-Host "MySQL 密码" -AsSecureString
    $passwordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
      $dbPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPtr)
    } finally {
      [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPtr)
    }
    $dbService = Read-Host "MySQL 服务名 [$($mysqlService.Name)]"
    if (-not $dbService) { $dbService = $mysqlService.Name }
  }

  $env:DB_HOST = $dbHost
  $env:DB_PORT = $dbPort
  $env:DB_USER = $dbUser
  $env:DB_NAME = "ebook_library"
  $env:DB_SERVICE = $dbService
  $env:PORT = "3000"
  $env:HOST = "127.0.0.1"
  $env:NODE_ENV = "production"
  if (-not $NonInteractive) { $env:DB_PASSWORD = $dbPassword }
  if (-not $env:DB_PASSWORD) { $env:DB_PASSWORD = "" }
  & node (Join-Path $projectRoot "backend\scripts\write-env.js")
  if ($LASTEXITCODE -ne 0) { Fail "无法生成 .env 配置文件。" }
} else {
  Write-Host "已找到 .env，保留现有数据库配置。"
}

Write-Step "安装后端依赖"
$backend = Join-Path $projectRoot "backend"
if (-not (Test-Path -LiteralPath (Join-Path $backend "node_modules"))) {
  Push-Location -LiteralPath $backend
  try {
    & npm install --omit=dev --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { Fail "npm 依赖安装失败，请检查网络后重试。" }
  } finally {
    Pop-Location
  }
} else {
  Write-Host "后端依赖已安装。"
}

Write-Step "创建文件目录"
$directories = @(
  (Join-Path $projectRoot "books"),
  (Join-Path $projectRoot "books\covers"),
  (Join-Path $projectRoot "books\.tmp"),
  (Join-Path $projectRoot "books\.trash"),
  (Join-Path $projectRoot "logs"),
  (Join-Path $projectRoot ".runtime")
)
foreach ($directory in $directories) {
  New-Item -ItemType Directory -Path $directory -Force | Out-Null
}

Write-Step "创建数据库和数据表"
Push-Location -LiteralPath $backend
try {
  & node "scripts\init-db.js"
  if ($LASTEXITCODE -ne 0) {
    Fail "数据库初始化失败。请检查 .env 中的 MySQL 主机、用户名和密码。"
  }
} finally {
  Pop-Location
}

Write-Step "检查数据库连接"
Push-Location -LiteralPath $backend
try {
  & node "scripts\ping-db.js"
  if ($LASTEXITCODE -ne 0) {
    Fail "数据库连接检查失败，请检查 MySQL 配置。"
  }
} finally {
  Pop-Location
}

Write-Step "检查电子书转换能力"
$calibre = Get-Command ebook-convert -ErrorAction SilentlyContinue
if (-not $calibre) {
  $possibleCalibre = @(
    "C:\Program Files\Calibre2\ebook-convert.exe",
    "C:\Program Files (x86)\Calibre2\ebook-convert.exe"
  ) | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
  $calibre = $possibleCalibre
}
if ($calibre) {
  Write-Host "已检测到 Calibre：$calibre"
} else {
  Write-Host "未检测到 Calibre。MOBI/AZW/AZW3 将使用内置浏览器解析器读取；安装 Calibre 可获得更好的排版兼容性。" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "安装完成。" -ForegroundColor Green
Write-Host "以后双击 start.bat 启动网站，双击 stop.bat 关闭网站。"
exit 0
