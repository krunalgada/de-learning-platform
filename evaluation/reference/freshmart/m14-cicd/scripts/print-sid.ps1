# print-sid.ps1 - turns an identity's client id into the SID (the number SQL knows it by).
# Only needed if CREATE USER ... FROM EXTERNAL PROVIDER fails. It changes nothing and calls nothing.
param(
    [Parameter(Mandatory = $true)][string]$ClientId
)

$guid = [guid]::Empty
if (-not [guid]::TryParse($ClientId, [ref]$guid)) {
    Write-Host "FAILED: that is not a client id. It looks like 00000000-0000-0000-0000-000000000000."
    exit 1
}
$hex = -join ($guid.ToByteArray() | ForEach-Object { $_.ToString("X2") })
Write-Host "0x$hex"
exit 0
