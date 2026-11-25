-- routes: one row per planned journey between two depots (30 rows, loaded by Scripts/PostDeployment.sql).
CREATE TABLE dbo.routes
(
    route_id      int NOT NULL,
    from_depot_id int NOT NULL,
    to_depot_id   int NOT NULL,
    distance_km   int NOT NULL,
    CONSTRAINT pk_routes PRIMARY KEY CLUSTERED (route_id),
    CONSTRAINT fk_routes_from_depot FOREIGN KEY (from_depot_id) REFERENCES dbo.depots (depot_id),
    CONSTRAINT fk_routes_to_depot FOREIGN KEY (to_depot_id) REFERENCES dbo.depots (depot_id),
    CONSTRAINT ck_routes_distance CHECK (distance_km > 0),
    CONSTRAINT ck_routes_two_depots CHECK (from_depot_id <> to_depot_id)
);
