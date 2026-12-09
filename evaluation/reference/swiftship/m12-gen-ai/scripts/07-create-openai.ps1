# 07-create-openai.ps1 - creates your Azure OpenAI resource and its two model deployments.
# Pay-as-you-go only. Run it again any time: Azure updates what is already there.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$AccountName,
    [Parameter(Mandatory = $true)][string]$Location
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

# The resource. The custom domain gives it its own web address, which managed identity sign-in needs.
az cognitiveservices account create --resource-group $ResourceGroup --name $AccountName --location $Location --kind OpenAI --sku S0 --custom-domain $AccountName --yes --output none
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the resource was not created."; exit 1 }

# Capacity 10 means at most 10,000 tokens a minute, which limits how fast money can be spent.
az cognitiveservices account deployment create --resource-group $ResourceGroup --name $AccountName --deployment-name embed --model-name text-embedding-3-small --model-version 1 --model-format OpenAI --sku-name GlobalStandard --sku-capacity 10 --output none
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the embed deployment was not created."; exit 1 }

az cognitiveservices account deployment create --resource-group $ResourceGroup --name $AccountName --deployment-name chat --model-name gpt-5-mini --model-version 2025-08-07 --model-format OpenAI --sku-name GlobalStandard --sku-capacity 10 --output none
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the chat deployment was not created."; exit 1 }

az cognitiveservices account deployment list --resource-group $ResourceGroup --name $AccountName --output table
if ($LASTEXITCODE -ne 0) { exit 1 }
