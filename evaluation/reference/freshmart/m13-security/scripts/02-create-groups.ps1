# 02-create-groups.ps1 - makes the two security groups and puts one person in each.
# Run it again any time: a group that exists is not made twice, and a person is not added twice.
param(
    [Parameter(Mandatory = $true)][string]$ManagersGroup,
    [Parameter(Mandatory = $true)][string]$DataOwnersGroup,
    [string]$TestUser = "<your-test-user>",
    [string]$WorkUser = "<your-work-user>"
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}
if ($TestUser -like "<*" -or $WorkUser -like "<*") {
    Write-Host "FAILED: replace <your-test-user> and <your-work-user> with the full user names (or pass -TestUser and -WorkUser)."
    exit 1
}

$failed = $false

function Add-GroupWithMember {
    param([string]$GroupName, [string]$UserName)

    # Does the group exist already?
    $groupId = az ad group show --group $GroupName --query id --output tsv 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $groupId) {
        $groupId = az ad group create --display-name $GroupName --mail-nickname $GroupName --query id --output tsv
        if ($LASTEXITCODE -ne 0 -or -not $groupId) {
            Write-Host "FAILED: the group $GroupName was not made."
            $script:failed = $true
            return
        }
        Write-Host "CREATED group $GroupName"
    }
    else {
        Write-Host "EXISTS  group $GroupName"
    }

    # Is the person in it already?
    $userId = az ad user show --id $UserName --query id --output tsv
    if ($LASTEXITCODE -ne 0 -or -not $userId) {
        Write-Host "FAILED: the user $UserName was not found in your tenant."
        $script:failed = $true
        return
    }
    $isMember = az ad group member check --group $GroupName --member-id $userId --query value --output tsv
    if ($isMember -eq "true") {
        Write-Host "EXISTS  $UserName is in $GroupName"
        return
    }
    az ad group member add --group $GroupName --member-id $userId --output none
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED: $UserName was not added to $GroupName."
        $script:failed = $true
        return
    }
    Write-Host "ADDED   $UserName to $GroupName"
}

Add-GroupWithMember -GroupName $ManagersGroup -UserName $TestUser
Add-GroupWithMember -GroupName $DataOwnersGroup -UserName $WorkUser

if ($failed) { exit 1 }
Write-Host "DONE: both groups are ready."
