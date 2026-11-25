# SwiftShip landing plan

## Where the raw files land

- Storage account: stssabdev (st + ss + my initials ab + dev), a storage account with the hierarchical namespace turned on.
- File system: landing.

## Folder rule

Every file goes to `<source>/<yyyy>/<mm>/<file name as received>`.

- Source folders: `rate_cards` (3 files) and `fuel_surcharges` (1 file).
- The year and month come from the month in the file name.
- The file name is never changed, so what landed is exactly what was sent.
- A file that already landed is skipped, never overwritten.

## Who may write

- Me, with my own Microsoft Entra sign-in, using the Storage Blob Data Contributor role on the storage account.
- Nobody uses the account keys: shared key access is off.

## Who may read

- The reporting sign-in used later by Fabric gets Storage Blob Data Reader only.
- Nobody else, and nothing is open to the public.
