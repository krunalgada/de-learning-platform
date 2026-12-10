# 20-always-encrypted.ps1 - turns on Always Encrypted for the date_of_birth column.
# The keys never reach the database: the master key is a certificate on THIS laptop, so only this laptop can read the column.
# Run it again any time: the certificate, both keys and the encryption are made only when they are missing.
# Before you start, run: Install-Module SqlServer -Scope CurrentUser
# Then pass your names: -SqlServer <your-sql-server> -Database <your-sql-database>
param(
    [string]$SqlServer = "<your-sql-server>",
    [string]$Database = "<your-sql-database>"
)
# Stop at the first error, so a failed step is never followed by "DONE."
$ErrorActionPreference = "Stop"

if ($SqlServer -like "<*" -or $Database -like "<*") {
    Write-Host "FAILED: replace <your-sql-server> and <your-sql-database> (or pass -SqlServer and -Database)."
    exit 1
}
if (-not (Get-Module -ListAvailable -Name SqlServer)) {
    Write-Host "FAILED: the SqlServer module is missing. Run: Install-Module SqlServer -Scope CurrentUser"
    exit 1
}
Import-Module SqlServer

# 1. The column master key: a self-signed certificate in your own certificate store.
$subject = "CN=CMK_contacts"
$cert = Get-ChildItem -Path "Cert:\CurrentUser\My" | Where-Object { $_.Subject -eq $subject } | Select-Object -First 1
if (-not $cert) {
    $cert = New-SelfSignedCertificate -Subject $subject -CertStoreLocation "Cert:\CurrentUser\My" -KeyExportPolicy NonExportable -Type DocumentEncryptionCert -KeyUsage DataEncipherment -KeySpec KeyExchange
    Write-Host "CREATED certificate $subject"
}
else {
    Write-Host "EXISTS  certificate $subject"
}

# 2. Connect. You sign in in a browser window, so no password is typed or stored.
$connection = "Server=$SqlServer.database.windows.net;Database=$Database;Encrypt=True;TrustServerCertificate=False;Connection Timeout=60;Authentication=Active Directory Interactive"
$db = Get-SqlDatabase -ConnectionString $connection -Encrypt Mandatory

# 3. Tell the database about the master key, then make the column encryption key.
if (-not $db.ColumnMasterKeys["CMK_contacts"]) {
    $settings = New-SqlCertificateStoreColumnMasterKeySettings -CertificateStoreLocation "CurrentUser" -Thumbprint $cert.Thumbprint
    New-SqlColumnMasterKey -Name "CMK_contacts" -InputObject $db -ColumnMasterKeySettings $settings | Out-Null
    Write-Host "CREATED column master key CMK_contacts"
}
if (-not $db.ColumnEncryptionKeys["CEK_contacts"]) {
    New-SqlColumnEncryptionKey -Name "CEK_contacts" -InputObject $db -ColumnMasterKey "CMK_contacts" | Out-Null
    Write-Host "CREATED column encryption key CEK_contacts"
}

# 4. Encrypt the column. Randomized: the same date gives different bytes each time, so nothing can be guessed from patterns.
$column = $db.Tables.Item("customer_contacts", "dbo").Columns["date_of_birth"]
if ($column.IsEncrypted) {
    Write-Host "EXISTS  date_of_birth is already encrypted"
}
else {
    $plan = New-SqlColumnEncryptionSettings -ColumnName "dbo.customer_contacts.date_of_birth" -EncryptionType "Randomized" -EncryptionKey "CEK_contacts"
    Set-SqlColumnEncryption -ColumnEncryptionSettings $plan -InputObject $db
    Write-Host "ENCRYPTED date_of_birth"
}
Write-Host "DONE."
