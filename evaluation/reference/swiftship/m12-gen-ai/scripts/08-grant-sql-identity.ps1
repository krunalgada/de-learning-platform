# 08-grant-sql-identity.ps1 - lets your SQL server's own identity call the models, and turns keys off.
# Run it again any time: the role is not added twice.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$SqlServer,
    [Parameter(Mandatory = $true)][string]$AccountName
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

# The id of the server's identity (made in M07).
$principalId = az sql server show --resource-group $ResourceGroup --name $SqlServer --query identity.principalId --output tsv
if ($LASTEXITCODE -ne 0 -or -not $principalId) {
    Write-Host "FAILED: the SQL server has no identity yet. See the Troubleshoot box in M12-L08."
    exit 1
}

$accountId = az cognitiveservices account show --resource-group $ResourceGroup --name $AccountName --query id --output tsv
if ($LASTEXITCODE -ne 0 -or -not $accountId) { Write-Host "FAILED: the Azure OpenAI resource was not found."; exit 1 }

# Permission to use the models, on this one resource only.
az role assignment create --assignee-object-id $principalId --assignee-principal-type ServicePrincipal --role "Cognitive Services OpenAI User" --scope $accountId --output none
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the role was not given."; exit 1 }

# Keys stop working for everyone: only Microsoft Entra sign-in is left.
az resource update --ids $accountId --set properties.disableLocalAuth=true --output none
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: key sign-in was not turned off."; exit 1 }

Write-Host "DONE: the SQL server can use the models, and keys are off."
