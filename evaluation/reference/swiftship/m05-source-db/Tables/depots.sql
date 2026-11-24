-- depots: one row per SwiftShip depot (12 rows, loaded by Scripts/PostDeployment.sql).
CREATE TABLE dbo.depots
(
    depot_id   int           NOT NULL,
    depot_name nvarchar(100) NOT NULL,
    city       nvarchar(50)  NOT NULL,
    opened_on  date          NOT NULL,
    CONSTRAINT pk_depots PRIMARY KEY CLUSTERED (depot_id)
);
