-- M13-L18. Run in {{SQL_DB}} as the work user. Safe to run twice.
-- Before you start, replace <your-test-user> (once) with the test user's full user name.
IF SCHEMA_ID('sec') IS NULL EXEC('CREATE SCHEMA sec');
GO

-- Who may see which region.
IF OBJECT_ID(N'sec.store_managers', N'U') IS NULL
    CREATE TABLE sec.store_managers
    (
        user_upn nvarchar(256) NOT NULL,
        region   nvarchar(20)  NOT NULL,
        CONSTRAINT pk_store_managers PRIMARY KEY CLUSTERED (user_upn, region)
    );
GO

INSERT INTO sec.store_managers (user_upn, region)
SELECT N'<your-test-user>', N'North'
WHERE NOT EXISTS (SELECT 1 FROM sec.store_managers WHERE user_upn = N'<your-test-user>' AND region = N'North');
GO

-- Take the policy off first, so the function under it can be replaced.
IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = N'store_policy')
    DROP SECURITY POLICY sec.store_policy;
GO

-- The rule. Members of db_owner (the work user, the pipelines, the API) always pass, so no copy ever loses rows.
-- Everyone else passes for the stores of the regions listed for them. ORIGINAL_LOGIN() is the account
-- that signed in, even when the person comes in through a group.
CREATE OR ALTER FUNCTION sec.fn_store_filter (@store_id int)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN
(
    SELECT 1 AS passes
    WHERE IS_MEMBER('db_owner') = 1
       OR EXISTS
          (
              SELECT 1
              FROM dbo.stores AS s
              INNER JOIN sec.store_managers AS m ON m.region = s.region
              WHERE s.store_id = @store_id
                AND m.user_upn = ORIGINAL_LOGIN()
          )
);
GO

CREATE SECURITY POLICY sec.store_policy
    ADD FILTER PREDICATE sec.fn_store_filter(store_id) ON dbo.orders
    WITH (STATE = ON);
GO
