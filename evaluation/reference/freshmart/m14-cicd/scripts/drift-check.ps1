# drift-check.ps1 - lists every difference between the database project (.dacpac) and a real database.
# It only asks SqlPackage for a report. It never changes the database.
#   Without -DropsOnly: any difference fails. Use it where the database should match the project exactly.
#   With -DropsOnly:    only a "Drop" fails (something in the database that is not in the project, so it was
#                       added by hand). Use it before a release, when new changes are still waiting.
param(
    [Parameter(Mandatory = $true)][string]$Dacpac,
    [Parameter(Mandatory = $true)][string]$Server,
    [Parameter(Mandatory = $true)][string]$Database,
    [switch]$DropsOnly,
    [string]$ReportPath = ""
)

if (-not (Get-Command sqlpackage -ErrorAction SilentlyContinue)) {
    Write-Host "FAILED: SqlPackage was not found. Install it: dotnet tool install -g microsoft.sqlpackage"
    exit 1
}
if (-not (Test-Path $Dacpac)) {
    Write-Host "FAILED: cannot find $Dacpac. Build the project first."
    exit 1
}
if ($Server -notlike "*.*") { $Server = "$Server.database.windows.net" }
if (-not $ReportPath) { $ReportPath = [System.IO.Path]::GetTempFileName() }

$connection = "Server=tcp:$Server,1433;Initial Catalog=$Database;Authentication=Active Directory Default;Encrypt=True;"
# DropObjectsNotInSource: also report what the database has and the project does not.
# ExcludeObjectTypes: users and permissions are set up per database on purpose, so they are not drift.
sqlpackage /Action:DeployReport "/SourceFile:$Dacpac" "/TargetConnectionString:$connection" "/OutputPath:$ReportPath" /TargetTimeout:90 /p:DropObjectsNotInSource=True "/p:ExcludeObjectTypes=Users;Logins;RoleMembership;Permissions;DatabaseRoles"
if ($LASTEXITCODE -ne 0) {
    Write-Host "FAILED: SqlPackage could not compare the project with $Database."
    exit 1
}

# The report is XML: <Operation Name="Create|Alter|Drop|..."> holding one <Item> per object.
# No readable report means we know nothing about the database, so that is a failure, never CLEAN.
$report = New-Object System.Xml.XmlDocument
try { $report.Load((Resolve-Path $ReportPath -ErrorAction Stop).Path) }
catch { Write-Host "FAILED: could not read the report from SqlPackage."; exit 1 }
if ($report.DocumentElement.LocalName -ne "DeploymentReport") {
    Write-Host "FAILED: that is not a SqlPackage deploy report."; exit 1
}
$total = 0
$drops = 0
foreach ($operation in $report.GetElementsByTagName("Operation")) {
    foreach ($item in $operation.GetElementsByTagName("Item")) {
        $name = $operation.GetAttribute("Name")
        Write-Host ("{0,-8} {1,-16} {2}" -f $name, $item.GetAttribute("Type"), $item.GetAttribute("Value"))
        $total++
        if ($name -eq "Drop") { $drops++ }
    }
}

if ($total -eq 0) {
    Write-Host "CLEAN: $Database matches the project."
    exit 0
}
if ($DropsOnly -and $drops -eq 0) {
    Write-Host "OK: nothing in $Database was added by hand. $total change(s) are waiting to be released."
    exit 0
}
Write-Host "DRIFT: $total difference(s) between the project and $Database."
exit 1
