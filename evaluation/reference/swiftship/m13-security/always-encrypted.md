# Always Encrypted on date_of_birth (M13-L20)

- Normal connection: the column shows bytes.
- Connection with Always Encrypted turned on, on the laptop that holds the certificate: the column shows dates.
- Test user: bytes, because it has no key.

If the certificate is lost the data cannot be read again. A real project keeps the key in Azure Key Vault.
