-- Run once. Fabric warehouse rules: bigint IDENTITY (no seed), varchar not nvarchar, date or datetime2 not datetime.
CREATE TABLE dim.calendar
(
    date_key     int         NOT NULL,  -- 20260901 means 2026-09-01
    calendar_date date       NOT NULL,
    year         smallint    NOT NULL,
    month_number smallint    NOT NULL,
    month_name   varchar(10) NOT NULL,
    day_name     varchar(10) NOT NULL,
    is_weekend   bit         NOT NULL
);

CREATE TABLE dim.depot
(
    depot_key  bigint IDENTITY NOT NULL,  -- the surrogate key: a number the warehouse hands out
    depot_id   int          NOT NULL,     -- the natural key: the id from the source
    depot_name varchar(100) NOT NULL,
    city       varchar(50)  NOT NULL,
    opened_on  date         NOT NULL
);

CREATE TABLE dim.route
(
    route_key     bigint IDENTITY NOT NULL,
    route_id      int NOT NULL,
    from_depot_id int NOT NULL,
    to_depot_id   int NOT NULL,
    distance_km   int NOT NULL
);

CREATE TABLE dim.customer
(
    customer_key bigint IDENTITY NOT NULL,
    customer_id  int         NOT NULL,
    first_name   varchar(50) NOT NULL,
    city         varchar(50) NOT NULL,
    account_type varchar(20) NOT NULL,
    valid_from   date        NOT NULL,  -- first day this version was true
    valid_to     date        NOT NULL,  -- last day this version was true (9999-12-31 = still true)
    is_current   bit         NOT NULL
);

CREATE TABLE fact.parcels
(
    date_key     int           NOT NULL,
    depot_key    bigint        NOT NULL,  -- the depot the parcel leaves from
    route_key    bigint        NOT NULL,
    customer_key bigint        NOT NULL,
    shipment_id  int           NOT NULL,  -- with parcel_id, the "degenerate dimension" that names the parcel
    parcel_id    int           NOT NULL,
    weight_kg    decimal(6, 1) NOT NULL,
    is_delivered bit           NOT NULL
);

-- Primary keys in Fabric are NOT ENFORCED: the warehouse does not check them, so our load must keep keys unique.
ALTER TABLE dim.calendar ADD CONSTRAINT pk_dim_calendar PRIMARY KEY NONCLUSTERED (date_key) NOT ENFORCED;
ALTER TABLE dim.depot ADD CONSTRAINT pk_dim_depot PRIMARY KEY NONCLUSTERED (depot_key) NOT ENFORCED;
ALTER TABLE dim.route ADD CONSTRAINT pk_dim_route PRIMARY KEY NONCLUSTERED (route_key) NOT ENFORCED;
ALTER TABLE dim.customer ADD CONSTRAINT pk_dim_customer PRIMARY KEY NONCLUSTERED (customer_key) NOT ENFORCED;
ALTER TABLE fact.parcels ADD CONSTRAINT pk_fact_parcels PRIMARY KEY NONCLUSTERED (shipment_id, parcel_id) NOT ENFORCED;
