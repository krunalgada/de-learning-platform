-- Lets Azure DevOps LOOK at the SwiftShip TEST database before a release. Run it in {{SQL_DB_TEST}} only.
IF DB_NAME() <> N'{{SQL_DB_TEST}}' THROW 50200, N'Wrong database. Connect to {{SQL_DB_TEST}} and run this again.', 1;

IF USER_ID(N'{{RELEASE_ID}}') IS NULL
    CREATE USER [{{RELEASE_ID}}] FROM EXTERNAL PROVIDER;

-- It may read rows, and read how objects are defined (to compare them). It may change nothing.
ALTER ROLE db_datareader ADD MEMBER [{{RELEASE_ID}}];
GRANT VIEW DEFINITION TO [{{RELEASE_ID}}];
