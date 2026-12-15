# 02-create-databases.ps1 - makes the test and production databases on your SQL server, both on the free offer.
# Run it again any time: a database that exists is not made twice.
param(
    [Parameter(Mandatory = $true)][string]$ResourceGroup,
    [Parameter(Mandatory = $true)][string]$SqlServer,
    [Parameter(Mandatory = $true)][string]$TestDatabase,
    [Parameter(Mandatory = $true)][string]$ProdDatabase
)

if (-not (Get-Command az -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: the Azure CLI (az) was not found. Install it (M01), then run this again."
    exit 1
}

foreach ($database in @($TestDatabase, $ProdDatabase)) {
    # Does the database exist already?
    $found = az sql db show --resource-group $ResourceGroup --server $SqlServer --name $database --query name --output tsv 2>$null
    if ($LASTEXITCODE -eq 0 -and $found) {
        Write-Host "EXISTS  database $database"
        continue
    }
    # use-free-limit: the free monthly allowance. AutoPause: when it is used up the database pauses, it never bills.
    az sql db create --resource-group $ResourceGroup --server $SqlServer --name $database --edition GeneralPurpose --family Gen5 --capacity 2 --compute-model Serverless --use-free-limit true --free-limit-exhaustion-behavior AutoPause --output none
    if ($LASTEXITCODE -ne 0) {
        Write-Host "FAILED: the database $database was not made."
        exit 1
    }
    Write-Host "CREATED database $database"
}
Write-Host "DONE: both databases are ready."
exit 0
