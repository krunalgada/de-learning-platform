-- route_group_members: which route is in which group (36 rows, loaded by Scripts/PostDeployment.sql).
-- A route can be in more than one group, so this is a many-to-many link table.
CREATE TABLE dbo.route_group_members
(
    group_id int NOT NULL,
    route_id int NOT NULL,
    CONSTRAINT pk_route_group_members PRIMARY KEY CLUSTERED (group_id, route_id),
    CONSTRAINT fk_route_group_members_group FOREIGN KEY (group_id) REFERENCES dbo.route_groups (group_id),
    CONSTRAINT fk_route_group_members_route FOREIGN KEY (route_id) REFERENCES dbo.routes (route_id)
);
