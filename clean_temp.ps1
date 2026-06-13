# Safe Cleanup Script - Removes temporary files
Write-Host "=== CLEANING TEMP FILES ===" -ForegroundColor Cyan

$cleanedSize = 0
$cleanedFiles = 0

$tempLocations = @(
    @{Path=$env:TEMP; Name="User Temp"},
    @{Path="C:\Windows\Temp"; Name="Windows Temp"},
    @{Path="$env:LOCALAPPDATA\Temp"; Name="Local AppData Temp"}
)

foreach ($loc in $tempLocations) {
    if (Test-Path $loc.Path) {
        Write-Host "`nCleaning $($loc.Name)... " -NoNewline
        
        try {
            $beforeSize = (Get-ChildItem -Path $loc.Path -Recurse -Force -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum -ErrorAction SilentlyContinue).Sum
            if ($beforeSize -eq $null) { $beforeSize = 0 }
            
            # Get files older than 1 day and delete them safely
            $oldFiles = Get-ChildItem -Path $loc.Path -Recurse -Force -ErrorAction SilentlyContinue | 
                        Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-1) -and -not $_.PSIsContainer }
            
            foreach ($file in $oldFiles) {
                try {
                    Remove-Item $file.FullName -Force -ErrorAction SilentlyContinue
                    $cleanedSize += $file.Length
                    $cleanedFiles++
                } catch { }
            }
            
            Write-Host "Cleaned $([math]::Round($cleanedSize/1MB, 2)) MB" -ForegroundColor Green
        } catch {
            Write-Host "Skipped (Access denied)" -ForegroundColor Yellow
        }
    }
}

Write-Host "`n=== TEMP CLEANUP COMPLETE ===" -ForegroundColor Green
Write-Host "Files deleted: $cleanedFiles"
Write-Host "Space freed: $([math]::Round($cleanedSize/1MB, 2)) MB"
