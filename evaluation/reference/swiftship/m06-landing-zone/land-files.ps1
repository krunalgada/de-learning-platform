# land-files.ps1 - copies the SwiftShip landing files into your ADLS Gen2 account.
# Each file goes to  <source>/<year>/<month>/<file name>  in the "landing" container.
# Run it again any time: files that already landed are skipped, never overwritten.
param(
    [Parameter(Mandatory = $true)][string]$StorageAccount,
    [Parameter(Mandatory = $true)][string]$SourceFolder
)

# Stop at once if the Azure CLI is missing, so no file is ever reported as landed by mistake.
if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

$landed = 0
$skipped = 0
$failed = 0

# Each sub-folder of the landing folder is one source, for example rate_cards.
foreach ($folder in Get-ChildItem -Path $SourceFolder -Directory) {
    foreach ($file in Get-ChildItem -Path $folder.FullName -File) {
        # The file name holds the month it belongs to, like 2026-11.
        $part = [regex]::Match($file.Name, '(\d{4})-(\d{2})')
        if (-not $part.Success) {
            Write-Host "FAILED $($folder.Name)/$($file.Name): no YYYY-MM in the file name"
            $failed++
            continue
        }
        $path = "$($folder.Name)/$($part.Groups[1].Value)/$($part.Groups[2].Value)/$($file.Name)"

        # --overwrite false: never replace a file that already landed.
        $lines = az storage fs file upload --file-system landing --path $path --source $file.FullName --overwrite false --account-name $StorageAccount --auth-mode login 2>&1 | ForEach-Object { "$_" }
        $text = $lines -join "`n"

        if ($LASTEXITCODE -eq 0) {
            Write-Host "LANDED $path"
            $landed++
        }
        elseif ($text -match '(?i)existing non-empty file|already exists|PathAlreadyExists') {
            Write-Host "SKIPPED ${path}: already landed"
            $skipped++
        }
        else {
            $firstLine = ($lines | Where-Object { $_.Trim() } | Select-Object -First 1)
            Write-Host "FAILED ${path}: $firstLine"
            $failed++
        }
    }
}

Write-Host "Landed $landed, skipped $skipped, failed $failed"
if ($failed -gt 0) { exit 1 }
