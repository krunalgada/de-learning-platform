-- M13-L19. Run in {{SQL_DB}} as the work user, after customer_contacts.sql. Safe to run twice.
-- email() shows the first letter and a fixed ending. partial(0, "XXXXX XXX", 3) hides all but the last 3 characters.
ALTER TABLE dbo.customer_contacts ALTER COLUMN email ADD MASKED WITH (FUNCTION = 'email()');
ALTER TABLE dbo.customer_contacts ALTER COLUMN phone ADD MASKED WITH (FUNCTION = 'partial(0,"XXXXX XXX",3)');
GO

-- Store managers may read the table, and see masked values.
GRANT SELECT ON dbo.customer_contacts TO store_reader;
GO

-- A second role, with no members yet: it shows how to let one group see one real column.
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'customer_service' AND type = 'R')
    CREATE ROLE customer_service;
GO

GRANT UNMASK ON dbo.customer_contacts (email) TO customer_service;
GO
