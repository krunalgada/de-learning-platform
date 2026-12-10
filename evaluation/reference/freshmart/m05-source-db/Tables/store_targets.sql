-- store_targets: the sales each store aims for in one month. One row per store per month.
CREATE TABLE dbo.store_targets
(
    store_id     int            NOT NULL,
    -- target_month: always the first day of the month (dbo.usp_set_store_target checks this).
    target_month date           NOT NULL,
    sales_target decimal(12, 2) NOT NULL,
    CONSTRAINT pk_store_targets PRIMARY KEY CLUSTERED (store_id, target_month),
    CONSTRAINT fk_store_targets_stores FOREIGN KEY (store_id) REFERENCES dbo.stores (store_id)
);
