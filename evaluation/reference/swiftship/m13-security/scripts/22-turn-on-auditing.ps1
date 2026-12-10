# 22-turn-on-auditing.ps1 - writes the SQL server's audit log to your storage account, keeps it 7 days.
# The server signs in to storage with its own identity (managed identity), so no storage key is used or stored.
# Run it again any time: the role is not added twice and the settings are just set again.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$SqlServer,
    [Parameter(Mandatory = $true)][string]$StorageAccount
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

# The server's own identity (made in M07-L11; the repair command is in M12-L08).
$principalId = az sql server show --resource-group $ResourceGroup --name $SqlServer --query identity.principalId --output tsv
if ($LASTEXITCODE -ne 0 -or -not $principalId) {
    Write-Host "FAILED: the SQL server has no identity yet. See the Troubleshoot box in M13-L22."
    exit 1
}

$storageId = az storage account show --resource-group $ResourceGroup --name $StorageAccount --query id --output tsv
if ($LASTEXITCODE -ne 0 -or -not $storageId) { Write-Host "FAILED: the storage account was not found."; exit 1 }

# Permission to write blobs, on this one storage account only.
$roleName = "Storage Blob Data Contributor"
$existing = az role assignment list --assignee $principalId --scope $storageId --role $roleName --query "[0].id" --output tsv
if (-not $existing) {
    az role assignment create --assignee-object-id $principalId --assignee-principal-type ServicePrincipal --role $roleName --scope $storageId --output none
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the role was not given."; exit 1 }
    Write-Host "GAVE    $roleName to the server's identity"
}

$subscriptionId = az account show --query id --output tsv
if ($LASTEXITCODE -ne 0 -or -not $subscriptionId) { Write-Host "FAILED: you are not signed in to Azure (az login)."; exit 1 }

# The audit settings. isManagedIdentityInUse is what says "use the server's identity, not a key".
$settings = @{
    properties = @{
        state                  = "Enabled"
        storageEndpoint        = "https://$StorageAccount.blob.core.windows.net/"
        isManagedIdentityInUse = $true
        retentionDays          = 7
        auditActionsAndGroups  = @("SUCCESSFUL_DATABASE_AUTHENTICATION_GROUP", "FAILED_DATABASE_AUTHENTICATION_GROUP", "BATCH_COMPLETED_GROUP")
    }
}
$bodyFile = [System.IO.Path]::GetTempFileName()
[System.IO.File]::WriteAllText($bodyFile, ($settings | ConvertTo-Json -Depth 5 -Compress), (New-Object System.Text.UTF8Encoding($false)))
$uri = "https://management.azure.com/subscriptions/$subscriptionId/resourceGroups/$ResourceGroup/providers/Microsoft.Sql/servers/$SqlServer/auditingSettings/default?api-version=2021-11-01"
az rest --method PUT --uri $uri --body "@$bodyFile" --output none
$status = $LASTEXITCODE
Remove-Item -Path $bodyFile -ErrorAction SilentlyContinue
if ($status -ne 0) { Write-Host "FAILED: auditing was not turned on."; exit 1 }

$state = az sql server audit-policy show --resource-group $ResourceGroup --name $SqlServer --query state --output tsv
if ($state -ne "Enabled") {
    Write-Host "FAILED: auditing says $state. Wait 2 minutes, so the new role can start working, then run this again."
    exit 1
}
Write-Host "DONE: auditing is $state. The first log file can take a few minutes to appear."
