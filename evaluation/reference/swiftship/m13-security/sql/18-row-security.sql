-- M13-L18. Run in {{SQL_DB}} as the work user. Safe to run twice.
-- Before you start, replace <your-test-user> (once) with the test user's full user name.
IF SCHEMA_ID('sec') IS NULL EXEC('CREATE SCHEMA sec');
GO

-- Who may see which area.
IF OBJECT_ID(N'sec.depot_managers', N'U') IS NULL
    CREATE TABLE sec.depot_managers
    (
        user_upn nvarchar(256) NOT NULL,
        area     nvarchar(50)  NOT NULL,
        CONSTRAINT pk_depot_managers PRIMARY KEY CLUSTERED (user_upn, area)
    );
GO

INSERT INTO sec.depot_managers (user_upn, area)
SELECT N'<your-test-user>', N'England'
WHERE NOT EXISTS (SELECT 1 FROM sec.depot_managers WHERE user_upn = N'<your-test-user>' AND area = N'England');
GO

-- Take the policy off first, so the function under it can be replaced.
IF EXISTS (SELECT 1 FROM sys.security_policies WHERE name = N'depot_policy')
    DROP SECURITY POLICY sec.depot_policy;
GO

-- The rule. Members of db_owner (the work user, the pipelines, the API) always pass, so no copy ever loses rows.
-- Everyone else passes for the shipments that start at a depot in an area listed for them. A depot's city is a
-- leaf of the network tree: its area is the city's parent or grandparent (no recursion is needed in a rule).
-- ORIGINAL_LOGIN() is the account that signed in, even when the person comes in through a group.
CREATE OR ALTER FUNCTION sec.fn_depot_filter (@route_id int)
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
              FROM dbo.routes AS r
              INNER JOIN dbo.depots AS d ON d.depot_id = r.from_depot_id
              INNER JOIN dbo.network_areas AS c ON c.area_name = d.city
              INNER JOIN dbo.network_areas AS p ON p.area_id = c.parent_area_id
              LEFT JOIN dbo.network_areas AS g ON g.area_id = p.parent_area_id
              INNER JOIN sec.depot_managers AS m ON m.area IN (p.area_name, g.area_name)
              WHERE r.route_id = @route_id
                AND m.user_upn = ORIGINAL_LOGIN()
          )
);
GO

CREATE SECURITY POLICY sec.depot_policy
    ADD FILTER PREDICATE sec.fn_depot_filter(route_id) ON dbo.shipments
    WITH (STATE = ON);
GO
