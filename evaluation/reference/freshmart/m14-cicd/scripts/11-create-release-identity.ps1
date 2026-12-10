# 11-create-release-identity.ps1 - makes the identity Azure DevOps uses to release to production.
# It has no secret. Azure trusts one thing: your draft service connection, named by the Issuer and
# Subject that Azure DevOps shows you. Copy both from that screen.
# Run it again any time: nothing is made twice, and a new Subject replaces the old one.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$IdentityName,
    [Parameter(Mandatory = $true)][string]$Issuer,
    [Parameter(Mandatory = $true)][string]$Subject
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

$clientId = az identity show --resource-group $ResourceGroup --name $IdentityName --query clientId --output tsv 2>$null
if ($LASTEXITCODE -ne 0 -or -not $clientId) {
    $clientId = az identity create --resource-group $ResourceGroup --name $IdentityName --query clientId --output tsv
    if ($LASTEXITCODE -ne 0 -or -not $clientId) { Write-Host "FAILED: the identity was not made."; exit 1 }
    Write-Host "CREATED identity $IdentityName"
}
else {
    Write-Host "EXISTS  identity $IdentityName"
}

$current = az identity federated-credential show --resource-group $ResourceGroup --identity-name $IdentityName --name azure-devops --query subject --output tsv 2>$null
if ($LASTEXITCODE -ne 0 -or -not $current) {
    az identity federated-credential create --resource-group $ResourceGroup --identity-name $IdentityName --name azure-devops --issuer $Issuer --subject $Subject --audiences api://AzureADTokenExchange --output none
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the federated credential was not made."; exit 1 }
    Write-Host "CREATED trust for the service connection"
}
elseif ($current -ne $Subject) {
    az identity federated-credential update --resource-group $ResourceGroup --identity-name $IdentityName --name azure-devops --issuer $Issuer --subject $Subject --audiences api://AzureADTokenExchange --output none
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the federated credential was not changed."; exit 1 }
    Write-Host "CHANGED trust to the new service connection"
}
else {
    Write-Host "EXISTS  trust for the service connection"
}

$tenantId = az account show --query tenantId --output tsv
$subscriptionId = az account show --query id --output tsv
$subscriptionName = az account show --query name --output tsv
Write-Host ""
Write-Host "For the service connection form (ids, not passwords):"
Write-Host "Subscription ID            $subscriptionId"
Write-Host "Subscription name          $subscriptionName"
Write-Host "Service principal (client) ID  $clientId"
Write-Host "Tenant ID                  $tenantId"
exit 0
