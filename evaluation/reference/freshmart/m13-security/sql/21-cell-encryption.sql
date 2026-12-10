-- M13-L21. Run in {{SQL_DB}} as the work user. Safe to run twice.
-- The database master key protects the certificate. M12 may have made it already.
IF NOT EXISTS (SELECT 1 FROM sys.symmetric_keys WHERE name = N'##MS_DatabaseMasterKey##')
    CREATE MASTER KEY;
GO

IF NOT EXISTS (SELECT 1 FROM sys.certificates WHERE name = N'cert_member_numbers')
    CREATE CERTIFICATE cert_member_numbers WITH SUBJECT = N'Protects the member numbers';
GO

IF NOT EXISTS (SELECT 1 FROM sys.symmetric_keys WHERE name = N'sk_member_numbers')
    CREATE SYMMETRIC KEY sk_member_numbers
        WITH ALGORITHM = AES_256
        ENCRYPTION BY CERTIFICATE cert_member_numbers;
GO

-- A column to hold the scrambled value. Encrypted values are bytes, so the type is varbinary.
IF COL_LENGTH(N'dbo.customer_contacts', N'member_number_enc') IS NULL
    ALTER TABLE dbo.customer_contacts ADD member_number_enc varbinary(256) NULL;
GO

-- Scramble every member number that is not scrambled yet. The plaintext column is named inside
-- EXEC, so this step also runs (and does nothing) after the plaintext column has been dropped.
IF COL_LENGTH(N'dbo.customer_contacts', N'member_number') IS NOT NULL
BEGIN
    OPEN SYMMETRIC KEY sk_member_numbers DECRYPTION BY CERTIFICATE cert_member_numbers;
    DECLARE @key uniqueidentifier = KEY_GUID(N'sk_member_numbers');
    EXEC sys.sp_executesql
        N'UPDATE dbo.customer_contacts SET member_number_enc = ENCRYPTBYKEY(@key, member_number) WHERE member_number_enc IS NULL;',
        N'@key uniqueidentifier',
        @key = @key;
    CLOSE SYMMETRIC KEY sk_member_numbers;
END;
GO

-- Only when every row is scrambled, drop the readable column.
IF COL_LENGTH(N'dbo.customer_contacts', N'member_number') IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM dbo.customer_contacts WHERE member_number_enc IS NULL)
    ALTER TABLE dbo.customer_contacts DROP COLUMN member_number;
GO
