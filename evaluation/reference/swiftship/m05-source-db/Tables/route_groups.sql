-- route_groups: named groups of routes that are managed together (4 rows, loaded by Scripts/PostDeployment.sql).
CREATE TABLE dbo.route_groups
(
    group_id   int          NOT NULL,
    group_name nvarchar(50) NOT NULL,
    CONSTRAINT pk_route_groups PRIMARY KEY CLUSTERED (group_id)
);
