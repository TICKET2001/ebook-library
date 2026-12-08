$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$pidFile = Join-Path $projectRoot ".runtime\backend.pid.json"

function Get-AppPort {
  $envPath = Join-Path $projectRoot ".env"
  if (Test-Path -LiteralPath $envPath) {
    $match = Get-Content -LiteralPath $envPath | Where-Object { $_ -match '^\s*PORT\s*=' } | Select-Object -First 1
    if ($match -and ($match -split "=", 2)[1].Trim() -match '^\d+$') {
      return [int](($match -split "=", 2)[1].Trim())
    }
  }
  return 3000
}

function Stop-ProjectProcess([int]$processId) {
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $processId" -ErrorAction SilentlyContinue
  if (-not $process) { return $false }
  $serverPath = [IO.Path]::GetFullPath((Join-Path $projectRoot "backend\server.js"))
  $normalizedCommandLine = $process.CommandLine.Replace("/", "\")
  $normalizedServerPath = $serverPath.Replace("/", "\")
  if ($normalizedCommandLine.IndexOf(
      $normalizedServerPath,
      [StringComparison]::OrdinalIgnoreCase
    ) -lt 0) {
    Write-Host "PID $processId 不属于当前 Folio 项目，未执行停止操作。" -ForegroundColor Yellow
    return $false
  }
  Stop-Process -Id $processId -Force
  return $true
}

$stopped = $false
if (Test-Path -LiteralPath $pidFile) {
  try {
    $saved = Get-Content -Raw -LiteralPath $pidFile | ConvertFrom-Json
    $stopped = Stop-ProjectProcess ([int]$saved.pid)
  } catch {
    Write-Host "PID 文件无效，将检查项目端口。" -ForegroundColor Yellow
  }
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
}

if (-not $stopped) {
  $port = Get-AppPort
  $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
  foreach ($connection in $listener) {
    if (Stop-ProjectProcess ([int]$connection.OwningProcess)) {
      $stopped = $true
      break
    }
  }
}

if ($stopped) {
  Start-Sleep -Milliseconds 500
  Write-Host "Folio 网站服务已关闭。" -ForegroundColor Green
} else {
  Write-Host "没有发现正在运行的 Folio 网站服务。"
}

Write-Host "MySQL 服务、数据库数据和 books 文件夹均未删除。"
exit 0
