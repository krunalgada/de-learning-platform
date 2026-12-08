# 21-remove-openai.ps1 - deletes the two deployments and the Azure OpenAI resource, then purges it.
# Without the purge the resource is only "soft deleted" and its name stays taken.
# Run it again any time: what is already gone is left alone.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$AccountName,
    [Parameter(Mandatory = $true)][string]$Location
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

$account = az cognitiveservices account list --resource-group $ResourceGroup --query "[?name=='$AccountName'].name" --output tsv
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: could not look for the resource."; exit 1 }

if ($account) {
    $deployments = az cognitiveservices account deployment list --resource-group $ResourceGroup --name $AccountName --query "[].name" --output tsv
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: could not list the deployments."; exit 1 }

    foreach ($deployment in $deployments) {
        az cognitiveservices account deployment delete --resource-group $ResourceGroup --name $AccountName --deployment-name $deployment
        if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the $deployment deployment was not deleted."; exit 1 }
    }

    az cognitiveservices account delete --resource-group $ResourceGroup --name $AccountName
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the resource was not deleted."; exit 1 }
}

# A deleted resource waits in a "soft deleted" list until it is purged.
$deleted = az cognitiveservices account list-deleted --query "[?name=='$AccountName'].name" --output tsv
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: could not look for the deleted resource."; exit 1 }

if ($deleted) {
    az cognitiveservices account purge --resource-group $ResourceGroup --name $AccountName --location $Location
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the resource was deleted but not purged."; exit 1 }
}

Write-Host "DONE: the deployments and the resource are gone."
