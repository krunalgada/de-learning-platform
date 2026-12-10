-- M13-L08. Safe to run twice. Run it as the work user, one numbered step at a time.
-- Before you start, replace <your-work-user> and <your-test-user> (both places each) with the full user names.

-- Step 1: the table that says who sees which area. The area * means "every area".
IF OBJECT_ID('sec.area_managers', 'U') IS NULL
    CREATE TABLE sec.area_managers
    (
        user_upn varchar(256) NOT NULL,
        area     varchar(50)  NOT NULL
    );

-- Step 2: the work user sees everything, so the M09 load keeps working. The test user sees England.
INSERT INTO sec.area_managers (user_upn, area)
SELECT '<your-work-user>', '*'
WHERE NOT EXISTS (SELECT 1 FROM sec.area_managers WHERE user_upn = '<your-work-user>' AND area = '*');

INSERT INTO sec.area_managers (user_upn, area)
SELECT '<your-test-user>', 'England'
WHERE NOT EXISTS (SELECT 1 FROM sec.area_managers WHERE user_upn = '<your-test-user>' AND area = 'England');

-- Step 3: take the policy off, so the function under it can be replaced.
IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = 'area_policy')
    DROP SECURITY POLICY sec.area_policy;

-- Step 4: the rule. A row passes when its depot is in an area the signed-in user is listed for (or *).
CREATE OR ALTER FUNCTION sec.fn_area_filter (@depot_key bigint)
RETURNS TABLE
WITH SCHEMABINDING
AS
RETURN
(
    SELECT 1 AS passes
    FROM dim.depot AS d
    WHERE d.depot_key = @depot_key
      AND EXISTS
          (
              SELECT 1
              FROM sec.area_managers AS m
              WHERE m.user_upn = USER_NAME()
                AND (m.area = '*' OR m.area = d.area)
          )
);

-- Step 5: switch the rule on for the two tables.
CREATE SECURITY POLICY sec.area_policy
    ADD FILTER PREDICATE sec.fn_area_filter(depot_key) ON dim.depot,
    ADD FILTER PREDICATE sec.fn_area_filter(depot_key) ON fact.parcels
    WITH (STATE = ON);

-- Step 6: the check that protects your pipeline. Run it as the work user.
-- The two numbers must be equal. If they are not, <your-work-user> is mistyped in step 2:
-- fix the row, and run the whole script again.
SELECT
    (SELECT COUNT(*) FROM fact.parcels) AS fact_rows_i_can_see,
    (SELECT COUNT(*) FROM {{LAKEHOUSE}}.silver.parcel_shipments) AS rows_in_silver;
