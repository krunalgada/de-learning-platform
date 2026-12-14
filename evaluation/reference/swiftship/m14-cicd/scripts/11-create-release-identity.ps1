# 11-create-release-identity.ps1 - makes the identity Azure DevOps uses to release to production.
# It has no secret. Run it twice:
#   1. without -Issuer and -Subject: makes the identity, lets it read the resource group, prints its ids.
#   2. with both, copied from your draft service connection: Azure then trusts that one connection.
# Run it again any time: nothing is made twice, and a new Subject replaces the old one.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$IdentityName,
    [string]$Issuer = "",
    [string]$Subject = ""
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

if ([bool]$Issuer -ne [bool]$Subject) {
    Write-Host "FAILED: give both -Issuer and -Subject, or neither."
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

# Signing in with az needs at least one role. Reader on this one resource group only lets it look.
$principalId = az identity show --resource-group $ResourceGroup --name $IdentityName --query principalId --output tsv
$groupId = az group show --name $ResourceGroup --query id --output tsv
if (-not $principalId -or -not $groupId) { Write-Host "FAILED: the identity or the resource group could not be read."; exit 1 }
$existing = az role assignment list --assignee $principalId --role Reader --scope $groupId --query "[0].id" --output tsv 2>$null
if (-not $existing) {
    az role assignment create --assignee-object-id $principalId --assignee-principal-type ServicePrincipal --role Reader --scope $groupId --output none
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the Reader role was not given."; exit 1 }
    Write-Host "GAVE    Reader on $ResourceGroup"
}
else {
    Write-Host "EXISTS  Reader on $ResourceGroup"
}

if ($Subject) {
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
if (-not $Subject) {
    Write-Host ""
    Write-Host "NEXT: start the service connection, then run this again with -Issuer and -Subject."
}
exit 0
