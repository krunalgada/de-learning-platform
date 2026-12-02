-- Run once. Fabric warehouse rules: bigint IDENTITY (no seed), varchar not nvarchar, date or datetime2 not datetime.
CREATE TABLE dim.calendar
(
    date_key     int         NOT NULL,  -- 20261015 means 2026-10-15
    calendar_date date       NOT NULL,
    year         smallint    NOT NULL,
    month_number smallint    NOT NULL,
    month_name   varchar(10) NOT NULL,
    day_name     varchar(10) NOT NULL,
    is_weekend   bit         NOT NULL
);

CREATE TABLE dim.store
(
    store_key  bigint IDENTITY NOT NULL,  -- the surrogate key: a number the warehouse hands out
    store_id   int          NOT NULL,     -- the natural key: the id from the source
    store_name varchar(100) NOT NULL,
    city       varchar(50)  NOT NULL,
    region     varchar(20)  NOT NULL,
    opened_on  date         NOT NULL
);

CREATE TABLE dim.product
(
    product_key  bigint IDENTITY NOT NULL,
    product_id   int          NOT NULL,
    product_name varchar(100) NOT NULL,
    category     varchar(30)  NOT NULL,
    is_active    bit          NOT NULL
);

CREATE TABLE dim.customer
(
    customer_key bigint IDENTITY NOT NULL,
    customer_id  int         NOT NULL,
    first_name   varchar(50) NOT NULL,
    city         varchar(50) NOT NULL,
    loyalty_tier varchar(10) NOT NULL,
    valid_from   date        NOT NULL,  -- first day this version was true
    valid_to     date        NOT NULL,  -- last day this version was true (9999-12-31 = still true)
    is_current   bit         NOT NULL
);

CREATE TABLE fact.sales
(
    date_key     int            NOT NULL,
    store_key    bigint         NOT NULL,
    product_key  bigint         NOT NULL,
    customer_key bigint         NOT NULL,
    order_id     int            NOT NULL,  -- with line_no, the "degenerate dimension" that names the order line
    line_no      int            NOT NULL,
    quantity     int            NOT NULL,
    unit_price   decimal(10, 2) NOT NULL,
    line_amount  decimal(12, 2) NOT NULL
);

-- Primary keys in Fabric are NOT ENFORCED: the warehouse does not check them, so our load must keep keys unique.
ALTER TABLE dim.calendar ADD CONSTRAINT pk_dim_calendar PRIMARY KEY NONCLUSTERED (date_key) NOT ENFORCED;
ALTER TABLE dim.store ADD CONSTRAINT pk_dim_store PRIMARY KEY NONCLUSTERED (store_key) NOT ENFORCED;
ALTER TABLE dim.product ADD CONSTRAINT pk_dim_product PRIMARY KEY NONCLUSTERED (product_key) NOT ENFORCED;
ALTER TABLE dim.customer ADD CONSTRAINT pk_dim_customer PRIMARY KEY NONCLUSTERED (customer_key) NOT ENFORCED;
ALTER TABLE fact.sales ADD CONSTRAINT pk_fact_sales PRIMARY KEY NONCLUSTERED (order_id, line_no) NOT ENFORCED;
