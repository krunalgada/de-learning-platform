# 24-register-api.ps1 - registers the data API in Microsoft Entra: one app, one scope, no secret.
# Run it again any time: the app is found by name, and each setting is changed only when it is missing.
param(
    [Parameter(Mandatory = $true)][string]$ApiApp
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

# The public client id of the Azure CLI itself: it is allowed to ask for a token for this API.
$azureCliClientId = "04b07795-8ddb-461a-bbee-02f9e1bf7b46"

# Writes a JSON body to a temporary file and sends it to Microsoft Graph as a PATCH.
function Send-GraphPatch {
    param([string]$ObjectId, $Body)
    $file = [System.IO.Path]::GetTempFileName()
    [System.IO.File]::WriteAllText($file, ($Body | ConvertTo-Json -Depth 8 -Compress), (New-Object System.Text.UTF8Encoding($false)))
    az rest --method PATCH --uri "https://graph.microsoft.com/v1.0/applications/$ObjectId" --headers "Content-Type=application/json" --body "@$file" --output none
    $status = $LASTEXITCODE
    Remove-Item -Path $file -ErrorAction SilentlyContinue
    return ($status -eq 0)
}

# 1. Find the app by its name, or make it. AzureADMyOrg: only people in your own tenant can sign in.
$appId = az ad app list --display-name $ApiApp --query "[0].appId" --output tsv
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: could not list app registrations (az login?)."; exit 1 }
if (-not $appId) {
    $appId = az ad app create --display-name $ApiApp --sign-in-audience AzureADMyOrg --query appId --output tsv
    if ($LASTEXITCODE -ne 0 -or -not $appId) { Write-Host "FAILED: the app was not made. Is your account allowed to register apps?"; exit 1 }
    Write-Host "CREATED app $ApiApp"
}
else {
    Write-Host "EXISTS  app $ApiApp"
}

# 2. Read what the app has now. A new app can take a moment to show up, so try a few times.
$app = $null
for ($try = 1; $try -le 5 -and -not $app; $try++) {
    $json = az ad app show --id $appId --output json
    if ($LASTEXITCODE -eq 0 -and $json) { $app = (($json -join "`n") | ConvertFrom-Json) }
    elseif ($try -lt 5) { Start-Sleep -Seconds 5 }
}
if (-not $app) { Write-Host "FAILED: the app could not be read."; exit 1 }

# 3. The web address of the API (api://<appId>), version 2 tokens, and one delegated scope: access_as_user.
$scope = @($app.api.oauth2PermissionScopes) | Where-Object { $_ -and $_.value -eq "access_as_user" } | Select-Object -First 1
$scopeId = if ($scope) { $scope.id } else { [guid]::NewGuid().ToString() }
$hasUri = @($app.identifierUris) -contains "api://$appId"
$hasV2 = $app.api.requestedAccessTokenVersion -eq 2
if (-not ($scope -and $hasUri -and $hasV2)) {
    $scopes = @($app.api.oauth2PermissionScopes | Where-Object { $_ })
    if (-not $scope) {
        $scopes += @{
            id                      = $scopeId
            value                   = "access_as_user"
            type                    = "User"
            isEnabled               = $true
            adminConsentDisplayName = "Use the data API"
            adminConsentDescription = "Lets the signed-in user call the data API."
            userConsentDisplayName  = "Use the data API"
            userConsentDescription  = "Lets the app call the data API as you."
        }
    }
    $body = @{
        identifierUris = @("api://$appId")
        api            = @{ requestedAccessTokenVersion = 2; oauth2PermissionScopes = $scopes }
    }
    if (-not (Send-GraphPatch -ObjectId $app.id -Body $body)) { Write-Host "FAILED: the scope was not set. Wait a minute and run this again."; exit 1 }
    Write-Host "SET     api://$appId with the scope access_as_user"
}

# 4. Let the Azure CLI ask for that scope, so you can test with your own sign-in.
$known = @($app.api.preAuthorizedApplications) | Where-Object { $_ -and $_.appId -eq $azureCliClientId }
if (-not $known) {
    $body = @{ api = @{ preAuthorizedApplications = @(@{ appId = $azureCliClientId; delegatedPermissionIds = @($scopeId) }) } }
    if (-not (Send-GraphPatch -ObjectId $app.id -Body $body)) { Write-Host "FAILED: the Azure CLI was not allowed. Wait a minute and run this again."; exit 1 }
    Write-Host "ALLOWED the Azure CLI to ask for the scope"
}

# 5. The app's entry in your tenant (a service principal). Sign-in needs it; the portal makes it for you, the CLI does not.
$principal = az ad sp list --filter "appId eq '$appId'" --query "[0].id" --output tsv
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: could not look for the service principal. Run this again."; exit 1 }
if (-not $principal) {
    az ad sp create --id $appId --output none
    if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: the service principal was not made. Wait a minute and run this again."; exit 1 }
    Write-Host "CREATED the service principal"
}

# Version 2 tokens name the API by its app id alone, so the audience is the id without api:// in front.
$tenantId = az account show --query tenantId --output tsv
Write-Host "DONE: no client secret was made."
Write-Host "audience: $appId"
Write-Host "issuer:   https://login.microsoftonline.com/$tenantId/v2.0"
