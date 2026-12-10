# run-sql-tests.ps1 - runs every .sql test in a folder against one database, in name order.
# It stops at the first test that fails and hands that failure back, so a pipeline turns red.
# It signs in the way you are already signed in (az login), with no password.
param(
    [Parameter(Mandatory = $true)][string]$Server,
    [Parameter(Mandatory = $true)][string]$Database,
    [Parameter(Mandatory = $true)][string]$Folder
)

if (-not (Get-Command sqlcmd -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: sqlcmd was not found."
    exit 1
}
# A short server name is enough: add the Azure ending.
if ($Server -notlike "*.*") { $Server = "$Server.database.windows.net" }

$files = @(Get-ChildItem -Path $Folder -Filter *.sql -ErrorAction SilentlyContinue | Sort-Object Name)
if ($files.Count -eq 0) {
    Write-Host "FAILED: no .sql tests in $Folder"
    exit 1
}

foreach ($file in $files) {
    Write-Host "RUN     $($file.Name)"
    # -b: a SQL error becomes a failed command. -l 90: wait for a sleeping database to wake up.
    sqlcmd -S "tcp:$Server,1433" -d $Database --authentication-method ActiveDirectoryDefault -l 90 -b -i $file.FullName
    if ($LASTEXITCODE -ne 0) {
        $code = $LASTEXITCODE
        Write-Host "FAILED  $($file.Name)"
        exit $code
    }
    Write-Host "PASSED  $($file.Name)"
}
Write-Host "DONE: $($files.Count) tests passed in $Database."
exit 0
