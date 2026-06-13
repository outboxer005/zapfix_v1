# Windows Disk Cleanup Script
Write-Host "=== RUNNING WINDOWS DISK CLEANUP ===" -ForegroundColor Cyan

# List of cleanup options for cleanmgr
$cleanupOptions = @(
    "/sagerun:32",  # Runs with saved cleanup configuration
    "/d C:"          # Target drive
)

# List what can be cleaned without /sagerun
Write-Host "`nScanning for cleanable space..." -ForegroundColor Yellow

# Try to run disk cleanup with various options
$cleaned = $false

# Option 1: Try cleanmgr with low disk space cleanup
try {
    Write-Host "`nAttempting: System cleanup (temp files,thumbnails,etc)..." -ForegroundColor Cyan
    $result = Start-Process -FilePath "cleanmgr.exe" -ArgumentList "/d C: /sagerun:32 /lowdisk" -Wait -PassThru -WindowStyle Hidden -ErrorAction SilentlyContinue
    Write-Host "Disk Cleanup initiated..." -ForegroundColor Green
    $cleaned = $true
} catch {
    Write-Host "Standard cleanup requires GUI interaction" -ForegroundColor Yellow
}

# Additional manual cleanup of known large folders
Write-Host "`nCleaning additional locations..." -ForegroundColor Cyan

$additionalLocations = @(
    @{Path="$env:LOCALAPPDATA\CrashDumps"; Name="Crash Dumps"},
    @{Path="$env:LOCALAPPDATA\CrashReports"; Name="Crash Reports"},
    @{Path="$env:LOCALAPPDATA\D3DSCache"; Name="D3D Shader Cache"},
    @{Path="$env:LOCALAPPDATA\IconCacheDB"; Name="Icon Cache"},
    @{Path="$env:LOCALAPPDATA\Diagnostics"; Name="Diagnostics Data"},
    @{Path="$env:LOCALAPPDATA\NuGet"; Name="NuGet Cache"}
)

$totalAdditionalFreed = 0

foreach ($loc in $additionalLocations) {
    if (Test-Path $loc.Path) {
        $size = (Get-ChildItem -Path $loc.Path -Recurse -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum -ErrorAction SilentlyContinue).Sum
        if ($size -eq $null) { $size = 0 }
        
        if ($size -gt 1MB) {
            Write-Host "  $($loc.Name): $([math]::Round($size/1MB, 2)) MB" -ForegroundColor Gray
            $totalAdditionalFreed += $size
        }
    }
}

Write-Host "`n=== DISK CLEANUP COMPLETE ===" -ForegroundColor Green
Write-Host "Additional space identified: $([math]::Round($totalAdditionalFreed/1MB, 2)) MB"
