# Temp File Cleanup Script
Write-Host "=== TEMP FILE ANALYSIS ===" -ForegroundColor Cyan

$tempLocations = @(
    $env:TEMP,
    "C:\Windows\Temp",
    "$env:LOCALAPPDATA\Temp"
)

$totalCleaned = 0
$totalFiles = 0

foreach ($location in $tempLocations) {
    if (Test-Path $location) {
        $files = Get-ChildItem -Path $location -Recurse -Force -ErrorAction SilentlyContinue
        $size = ($files | Measure-Object -Property Length -Sum -ErrorAction SilentlyContinue).Sum
        
        if ($size -eq $null) { $size = 0 }
        
        Write-Host "`nLocation: $location" -ForegroundColor Yellow
        Write-Host "  Files found: $($files.Count)"
        Write-Host "  Size: $([math]::Round($size/1MB, 2)) MB"
        
        # Clean files older than 1 day
        $oldFiles = $files | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-1) }
        $oldSize = ($oldFiles | Measure-Object -Property Length -Sum -ErrorAction SilentlyContinue).Sum
        if ($oldSize -eq $null) { $oldSize = 0 }
        
        Write-Host "  Safe to clean (older than 1 day): $([math]::Round($oldSize/1MB, 2)) MB"
        
        $totalCleaned += $oldSize
        $totalFiles += $oldFiles.Count
    }
}

Write-Host "`n=== SUMMARY ===" -ForegroundColor Green
Write-Host "Total files that can be safely cleaned: $totalFiles"
Write-Host "Total size that can be freed: $([math]::Round($totalCleaned/1MB, 2)) MB"
