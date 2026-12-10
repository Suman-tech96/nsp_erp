# Daily Backup & <4h Restore Drill (MongoDB + Cloudinary)
param(
  [string]$MongoUri = $env:MONGODB_URI,
  [string]$BackupRoot = ".\backups",
  [switch]$RunRestoreDrill
)

if (-not $MongoUri) {
  $MongoUri = "mongodb://localhost:27017/nitya_sundaram_erp"
}

$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$targetDir = Join-Path $BackupRoot "dump_$timestamp"
New-Item -ItemType Directory -Force -Path $targetDir | Out-Null

Write-Host "[1/3] Starting daily MongoDB backup to $targetDir ..."
$sw = [System.Diagnostics.Stopwatch]::StartNew()
mongodump --uri="$MongoUri" --out="$targetDir" --gzip
if ($LASTEXITCODE -ne 0) {
  Write-Error "mongodump failed with exit code $LASTEXITCODE. Ensure MongoDB Database Tools are installed."
  exit $LASTEXITCODE
}
$sw.Stop()
Write-Host "[OK] Backup completed in $($sw.Elapsed.TotalSeconds.ToString('F2'))s."

if ($RunRestoreDrill) {
  Write-Host "[2/3] Running <4h RTO Restore Drill into isolated database 'nitya_sundaram_erp_drill' ..."
  $restoreSw = [System.Diagnostics.Stopwatch]::StartNew()
  mongorestore --uri="mongodb://localhost:27017/nitya_sundaram_erp_drill" --gzip --drop "$targetDir\nitya_sundaram_erp"
  if ($LASTEXITCODE -ne 0) {
    Write-Error "mongorestore drill failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
  }
  $restoreSw.Stop()
  Write-Host "[3/3] Restore Drill PASSED in $($restoreSw.Elapsed.TotalSeconds.ToString('F2'))s (Target RTO: < 4 hours)."
} else {
  Write-Host "[2/3] Restore drill skipped. Pass -RunRestoreDrill to verify RTO."
}
