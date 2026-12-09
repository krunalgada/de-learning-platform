# 22-turn-off-auditing.ps1 - stops the audit log. Do this when the lesson is finished.
# Run it again any time: turning off something that is already off changes nothing.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$SqlServer
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

az sql server audit-policy update --resource-group $ResourceGroup --name $SqlServer --state Disabled --output none
if ($LASTEXITCODE -ne 0) { Write-Host "FAILED: auditing was not turned off."; exit 1 }

$state = az sql server audit-policy show --resource-group $ResourceGroup --name $SqlServer --query state --output tsv
if ($state -ne "Disabled") { Write-Host "FAILED: auditing still says $state."; exit 1 }
Write-Host "DONE: auditing is Disabled."
