-- Lets GitHub's identity deploy to the SwiftShip TEST database. Run it in {{SQL_DB_TEST}} only.
-- The first line stops the script in any other database, so GitHub can never get a user in production.
IF DB_NAME() <> N'{{SQL_DB_TEST}}' THROW 50200, N'Wrong database. Connect to {{SQL_DB_TEST}} and run this again.', 1;

-- A database user for the identity. It signs in with Microsoft Entra, so there is nothing secret to store.
IF USER_ID(N'{{DEPLOY_ID}}') IS NULL
    CREATE USER [{{DEPLOY_ID}}] FROM EXTERNAL PROVIDER;

-- db_owner: publishing creates and changes tables, views and procedures.
ALTER ROLE db_owner ADD MEMBER [{{DEPLOY_ID}}];
