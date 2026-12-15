# 12-stop-logs.ps1 - deletes what 11-send-logs.ps1 made: first the diagnostic setting, then the Log Analytics workspace.
# A plain delete is a "soft delete" (the workspace can be recovered for 14 days), and nothing bills after it.
# Run it again any time: what is already gone is left alone.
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

# 1. The diagnostic setting. If the database is gone there is nothing to delete.
$databaseId = az sql db show --resource-group $ResourceGroup --server $SqlServer --name $Database --query id --output tsv 2>$null
if ($LASTEXITCODE -eq 0 -and $databaseId) {
    $found = az monitor diagnostic-settings show --name $SettingName --resource $databaseId --query name --output tsv 2>$null
    if ($LASTEXITCODE -eq 0 -and $found) {
        az monitor diagnostic-settings delete --name $SettingName --resource $databaseId
        if ($LASTEXITCODE -ne 0) {
            Write-Host "FAILED: the diagnostic setting $SettingName was not deleted."
            exit 1
        }
        Write-Host "DELETED diagnostic setting $SettingName"
    }
    else {
        Write-Host "GONE    diagnostic setting $SettingName"
    }
}
else {
    Write-Host "GONE    database $Database (so no diagnostic setting)"
}

# 2. The workspace.
$workspace = az monitor log-analytics workspace show --resource-group $ResourceGroup --workspace-name $LogWorkspace --query name --output tsv 2>$null
if ($LASTEXITCODE -eq 0 -and $workspace) {
    az monitor log-analytics workspace delete --resource-group $ResourceGroup --workspace-name $LogWorkspace --yes
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED: the workspace $LogWorkspace was not deleted."
        exit 1
    }
    Write-Host "DELETED workspace $LogWorkspace"
}
else {
    Write-Host "GONE    workspace $LogWorkspace"
}
Write-Host "DONE: nothing from this lesson is left running."
exit 0
