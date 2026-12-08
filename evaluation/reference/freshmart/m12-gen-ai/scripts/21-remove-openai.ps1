# 21-remove-openai.ps1 - deletes the two deployments and the Azure OpenAI resource, then purges it.
# Without the purge the resource is only "soft deleted" and its name stays taken.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$AccountName,
    [Parameter(Mandatory = $true)][string]$Location
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

foreach ($deployment in 'embed', 'chat') {
    az cognitiveservices account deployment delete --resource-group $ResourceGroup --name $AccountName --deployment-name $deployment
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the $deployment deployment was not deleted."; exit 1 }
}

az cognitiveservices account delete --resource-group $ResourceGroup --name $AccountName
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the resource was not deleted."; exit 1 }

az cognitiveservices account purge --resource-group $ResourceGroup --name $AccountName --location $Location
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the resource was deleted but not purged."; exit 1 }

Write-Host "DONE: the deployments and the resource are gone."
