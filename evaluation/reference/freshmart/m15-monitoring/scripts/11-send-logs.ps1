# 11-send-logs.ps1 - makes a Log Analytics workspace and tells your DEV database to send its logs there.
# It makes exactly two things: the workspace, and a diagnostic setting called diag-to-log on the database.
# Run it again any time: a workspace or setting that exists is not made twice. 12-stop-logs.ps1 deletes both.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$SqlServer,
    [Parameter(Mandatory = $true)][string]$Database,
    [Parameter(Mandatory = $true)][string]$LogWorkspace,
    [string]$SettingName = "diag-to-log"
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

# 1. The workspace. Logs are kept 30 days. The first 5 GB a month are free; this course sends a few megabytes.
$workspaceId = az monitor log-analytics workspace show --resource-group $ResourceGroup --workspace-name $LogWorkspace --query id --output tsv 2>$null
if ($LASTEXITCODE -eq 0 -and $workspaceId) {
    Write-Host "EXISTS  workspace $LogWorkspace"
}
else {
    az monitor log-analytics workspace create --resource-group $ResourceGroup --workspace-name $LogWorkspace --retention-time 30 --output none
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED: the workspace $LogWorkspace was not made."
        exit 1
    }
    $workspaceId = az monitor log-analytics workspace show --resource-group $ResourceGroup --workspace-name $LogWorkspace --query id --output tsv
    if ($LASTEXITCODE -ne 0 -or -not $workspaceId) {
        Write-Host "FAILED: the workspace was made but its id could not be read."
        exit 1
    }
    Write-Host "CREATED workspace $LogWorkspace"
}

# 2. The database's own resource id: the diagnostic setting is attached to it.
$databaseId = az sql db show --resource-group $ResourceGroup --server $SqlServer --name $Database --query id --output tsv
if ($LASTEXITCODE -ne 0 -or -not $databaseId) {
    Write-Host "FAILED: the database $Database was not found on $SqlServer."
    exit 1
}

# 3. The diagnostic setting. No key is used: the setting points at the workspace by its resource id.
$found = az monitor diagnostic-settings show --name $SettingName --resource $databaseId --query name --output tsv 2>$null
if ($LASTEXITCODE -eq 0 -and $found) {
    Write-Host "EXISTS  diagnostic setting $SettingName"
    Write-Host "DONE: logs are flowing to $LogWorkspace."
    exit 0
}

# The category lists go in small files, because PowerShell 5.1 drops the double quotes of JSON typed on the command line.
$folder = Join-Path ([System.IO.Path]::GetTempPath()) ("diag-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $folder | Out-Null
$logsFile = Join-Path $folder "logs.json"
$metricsFile = Join-Path $folder "metrics.json"
$categories = @("Errors", "Deadlocks", "Blocks", "Timeouts", "QueryStoreRuntimeStatistics", "QueryStoreWaitStatistics")
$logsJson = "[" + (($categories | ForEach-Object { '{"category":"' + $_ + '","enabled":true}' }) -join ",") + "]"
Set-Content -Path $logsFile -Value $logsJson -Encoding Ascii
Set-Content -Path $metricsFile -Value '[{"category":"Basic","enabled":true}]' -Encoding Ascii

az monitor diagnostic-settings create --name $SettingName --resource $databaseId --workspace $workspaceId --logs "@$logsFile" --metrics "@$metricsFile" --output none
$created = $LASTEXITCODE
Remove-Item -Path $folder -Recurse -Force -ErrorAction SilentlyContinue
if ($created -ne 0) {
    Write-Host "FAILED: the diagnostic setting $SettingName was not made."
    exit 1
}
Write-Host "CREATED diagnostic setting $SettingName"
Write-Host "DONE: logs are flowing to $LogWorkspace."
exit 0
