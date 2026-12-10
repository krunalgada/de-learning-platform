# 05-create-deploy-identity.ps1 - makes the identity GitHub uses to deploy to the TEST database.
# It has no secret. Azure trusts one thing: a workflow running on the main branch of your repo.
# Run it again any time: nothing is made twice, and a wrong user or repo name is put right.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$IdentityName,
    [Parameter(Mandatory = $true)][string]$Repo,
    [string]$GitHubUser = "<your-github-user>"
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}
if ($GitHubUser -like "<*") {
    Write-Host "FAILED: replace <your-github-user> with your GitHub user name (or pass -GitHubUser)."
    exit 1
}

# The identity (a "user-assigned managed identity": an account for a program, not for a person).
$clientId = az identity show --resource-group $ResourceGroup --name $IdentityName --query clientId --output tsv 2>$null
if ($LASTEXITCODE -ne 0 -or -not $clientId) {
    $clientId = az identity create --resource-group $ResourceGroup --name $IdentityName --query clientId --output tsv
    if ($LASTEXITCODE -ne 0 -or -not $clientId) { Write-Host "FAILED: the identity was not made."; exit 1 }
    Write-Host "CREATED identity $IdentityName"
}
else {
    Write-Host "EXISTS  identity $IdentityName"
}

# The federated credential: which outside sign-in Azure accepts for this identity.
$issuer = "https://token.actions.githubusercontent.com"
$subject = "repo:${GitHubUser}/${Repo}:ref:refs/heads/main"
$current = az identity federated-credential show --resource-group $ResourceGroup --identity-name $IdentityName --name github-main --query subject --output tsv 2>$null
if ($LASTEXITCODE -ne 0 -or -not $current) {
    az identity federated-credential create --resource-group $ResourceGroup --identity-name $IdentityName --name github-main --issuer $issuer --subject $subject --audiences api://AzureADTokenExchange --output none
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the federated credential was not made."; exit 1 }
    Write-Host "CREATED trust for $subject"
}
elseif ($current -ne $subject) {
    az identity federated-credential update --resource-group $ResourceGroup --identity-name $IdentityName --name github-main --issuer $issuer --subject $subject --audiences api://AzureADTokenExchange --output none
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the federated credential was not changed."; exit 1 }
    Write-Host "CHANGED trust to $subject"
}
else {
    Write-Host "EXISTS  trust for $subject"
}

$tenantId = az account show --query tenantId --output tsv
$subscriptionId = az account show --query id --output tsv
Write-Host ""
Write-Host "Three ids for your GitHub repository secrets (ids, not passwords):"
Write-Host "AZURE_CLIENT_ID        $clientId"
Write-Host "AZURE_TENANT_ID        $tenantId"
Write-Host "AZURE_SUBSCRIPTION_ID  $subscriptionId"
exit 0
