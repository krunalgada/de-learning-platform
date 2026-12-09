-- M13-L08. Safe to run twice. Run it as the work user, one numbered step at a time.
-- Before you start, replace <your-work-user> and <your-test-user> (both places each) with the full user names.

-- Step 1: the table that says who sees which region. The region * means "every region".
IF OBJECT_ID('sec.region_managers', 'U') IS NULL
    CREATE TABLE sec.region_managers
    (
        user_upn varchar(256) NOT NULL,
        region   varchar(20)  NOT NULL
    );

-- Step 2: the work user sees everything, so the M09 load keeps working. The test user sees North.
INSERT INTO sec.region_managers (user_upn, region)
SELECT '<your-work-user>', '*'
WHERE NOT EXISTS (SELECT 1 FROM sec.region_managers WHERE user_upn = '<your-work-user>' AND region = '*');

INSERT INTO sec.region_managers (user_upn, region)
SELECT '<your-test-user>', 'North'
WHERE NOT EXISTS (SELECT 1 FROM sec.region_managers WHERE user_upn = '<your-test-user>' AND region = 'North');

-- Step 3: take the policy off, so the function under it can be replaced.
IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = 'region_policy')
    DROP SECURITY POLICY sec.region_policy;

-- Step 4: the rule. A row passes when its store is in a region the signed-in user is listed for (or *).
CREATE OR ALTER FUNCTION sec.fn_region_filter (@store_key bigint)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN
(
    SELECT 1 AS passes
    FROM dim.store AS s
    WHERE s.store_key = @store_key
      AND EXISTS
          (
              SELECT 1
              FROM sec.region_managers AS m
              WHERE m.user_upn = USER_NAME()
                AND (m.region = '*' OR m.region = s.region)
          )
);

-- Step 5: switch the rule on for the two tables.
CREATE SECURITY POLICY sec.region_policy
    ADD FILTER PREDICATE sec.fn_region_filter(store_key) ON dim.store,
    ADD FILTER PREDICATE sec.fn_region_filter(store_key) ON fact.sales
    WITH (STATE = ON);

-- Step 6: the check that protects your pipeline. Run it as the work user.
-- The two numbers must be equal. If they are not, <your-work-user> is mistyped in step 2:
-- fix the row, and run the whole script again.
SELECT
    (SELECT COUNT(*) FROM fact.sales) AS fact_rows_i_can_see,
    (SELECT COUNT(*) FROM {{LAKEHOUSE}}.silver.sales_lines) AS rows_in_silver;
