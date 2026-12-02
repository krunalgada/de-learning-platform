-- network_areas: the SwiftShip network tree (19 rows, loaded by Scripts/PostDeployment.sql).
-- Each row points at its parent; the one row with no parent (NULL) is the top of the tree.
CREATE TABLE dbo.network_areas
(
    area_id        int          NOT NULL,
    area_name      nvarchar(50) NOT NULL,
    parent_area_id int          NULL,
    CONSTRAINT pk_network_areas PRIMARY KEY CLUSTERED (area_id),
    CONSTRAINT fk_network_areas_parent FOREIGN KEY (parent_area_id) REFERENCES dbo.network_areas (area_id),
    CONSTRAINT ck_network_areas_not_own_parent CHECK (parent_area_id <> area_id)
);
