-- depot_targets: the parcels each depot aims to handle in one month. One row per depot per month.
CREATE TABLE dbo.depot_targets
(
    depot_id       int  NOT NULL,
    -- target_month: always the first day of the month (dbo.usp_set_depot_target checks this).
    target_month   date NOT NULL,
    parcels_target int  NOT NULL,
    CONSTRAINT pk_depot_targets PRIMARY KEY CLUSTERED (depot_id, target_month),
    CONSTRAINT fk_depot_targets_depots FOREIGN KEY (depot_id) REFERENCES dbo.depots (depot_id)
);
