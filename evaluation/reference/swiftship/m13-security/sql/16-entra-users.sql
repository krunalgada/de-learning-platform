-- M13-L16. Run in {{SQL_DB}} as the work user (the server's Microsoft Entra admin). Safe to run twice.
-- A database user for the managers group. The group lives in Microsoft Entra, so no password exists here.
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'{{MANAGERS_GROUP}}')
    CREATE USER [{{MANAGERS_GROUP}}] FROM EXTERNAL PROVIDER;
GO

-- A database role: a named bundle of permissions. Permissions go to the role, so they are easy to find.
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'depot_reader' AND type = 'R')
    CREATE ROLE depot_reader;
GO

-- Put the group in the role (only when it is not in it yet).
IF NOT EXISTS
(
    SELECT 1
    FROM sys.database_role_members AS rm
    INNER JOIN sys.database_principals AS r ON r.principal_id = rm.role_principal_id
    INNER JOIN sys.database_principals AS m ON m.principal_id = rm.member_principal_id
    WHERE r.name = N'depot_reader'
      AND m.name = N'{{MANAGERS_GROUP}}'
)
    ALTER ROLE depot_reader ADD MEMBER [{{MANAGERS_GROUP}}];
GO
