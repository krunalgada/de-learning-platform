-- Lets Azure DevOps release to the SwiftShip PRODUCTION database. Run it in {{SQL_DB_PROD}} only.
IF DB_NAME() <> N'{{SQL_DB_PROD}}' THROW 50200, N'Wrong database. Connect to {{SQL_DB_PROD}} and run this again.', 1;

IF USER_ID(N'{{RELEASE_ID}}') IS NULL
    CREATE USER [{{RELEASE_ID}}] FROM EXTERNAL PROVIDER;

-- db_owner: the release creates and changes tables, views and procedures.
ALTER ROLE db_owner ADD MEMBER [{{RELEASE_ID}}];
