-- A route can be in many groups and a group holds many routes, so we need a bridge table between them.
-- Run the CREATE TABLE and ALTER TABLE statements once.
CREATE TABLE dim.route_group
(
    group_key  bigint IDENTITY NOT NULL,
    group_id   int         NOT NULL,
    group_name varchar(50) NOT NULL
);

CREATE TABLE dim.route_group_bridge
(
    group_key bigint NOT NULL,
    route_key bigint NOT NULL
);

ALTER TABLE dim.route_group ADD CONSTRAINT pk_dim_route_group PRIMARY KEY NONCLUSTERED (group_key) NOT ENFORCED;
ALTER TABLE dim.route_group_bridge ADD CONSTRAINT pk_dim_route_group_bridge PRIMARY KEY NONCLUSTERED (group_key, route_key) NOT ENFORCED;

-- The unknown group (key -1), safe to run twice.
SET IDENTITY_INSERT dim.route_group ON;
INSERT INTO dim.route_group (group_key, group_id, group_name)
SELECT -1, -1, 'Unknown'
WHERE NOT EXISTS (SELECT 1 FROM dim.route_group WHERE group_key = -1);
SET IDENTITY_INSERT dim.route_group OFF;

DBCC CHECKIDENT('dim.route_group', RESEED);

-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_route_groups;

-- The groups are merged (a dimension is never emptied). The bridge only holds keys, so it is rebuilt each run.
CREATE PROCEDURE etl.usp_load_route_groups
AS
BEGIN
    DECLARE @groups_changed int;
    DECLARE @bridge_rows int;

    MERGE dim.route_group AS t
    USING
    (
        SELECT
            CAST(group_id AS int)           AS group_id,
            CAST(group_name AS varchar(50)) AS group_name
        FROM stg.route_groups
    ) AS s
        ON t.group_id = s.group_id
    WHEN MATCHED AND EXISTS (SELECT s.group_name EXCEPT SELECT t.group_name) THEN
        UPDATE SET t.group_name = s.group_name
    WHEN NOT MATCHED BY TARGET THEN
        INSERT (group_id, group_name)
        VALUES (s.group_id, s.group_name);

    SET @groups_changed = @@ROWCOUNT;

    TRUNCATE TABLE dim.route_group_bridge;

    INSERT INTO dim.route_group_bridge (group_key, route_key)
    SELECT g.group_key, r.route_key
    FROM stg.route_group_members AS m
    INNER JOIN dim.route_group AS g ON g.group_id = m.group_id
    INNER JOIN dim.route AS r ON r.route_id = m.route_id;

    SET @bridge_rows = @@ROWCOUNT;

    SELECT @groups_changed AS groups_changed, @bridge_rows AS bridge_rows, COUNT(*) AS dim_route_group_rows
    FROM dim.route_group;
END;
