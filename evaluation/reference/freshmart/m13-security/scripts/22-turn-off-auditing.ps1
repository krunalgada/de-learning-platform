# 22-turn-off-auditing.ps1 - stops the audit log and takes back the storage role. Do this when the lesson is finished.
# Run it again any time: auditing that is already off stays off, and a role that is already gone is skipped.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$SqlServer,
    [Parameter(Mandatory = $true)][string]$StorageAccount
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

az sql server audit-policy update --resource-group $ResourceGroup --name $SqlServer --state Disabled --output none
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: auditing was not turned off."; exit 1 }

$state = az sql server audit-policy show --resource-group $ResourceGroup --name $SqlServer --query state --output tsv
if ($state -ne "Disabled") { Write-Host "FAILED: auditing still says $state."; exit 1 }

# Take back what the turn-on script gave: this one role, for the server's identity, on this one storage account.
$principalId = az sql server show --resource-group $ResourceGroup --name $SqlServer --query identity.principalId --output tsv
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: auditing is off, but the SQL server could not be read, so the role was not removed. Run this again."; exit 1 }

# A server with no identity cannot hold a role, so there is nothing to remove.
if ($principalId) {
    $storageId = az storage account show --resource-group $ResourceGroup --name $StorageAccount --query id --output tsv
    if ($LASTEXITCODE -ne 0 -or -not $storageId) { Write-Host "FAILED: auditing is off, but the storage account was not found, so the role was not removed."; exit 1 }

    $roleName = "Storage Blob Data Contributor"
    $existing = az role assignment list --assignee $principalId --scope $storageId --role $roleName --query "[0].id" --output tsv
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: auditing is off, but the roles could not be read. Run this again."; exit 1 }
    if ($existing) {
        az role assignment delete --assignee $principalId --role $roleName --scope $storageId --output none
        if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: auditing is off, but the role was not removed. Run this again."; exit 1 }
        Write-Host "REMOVED $roleName from the server's identity"
    }
}

Write-Host "DONE: auditing is Disabled."
