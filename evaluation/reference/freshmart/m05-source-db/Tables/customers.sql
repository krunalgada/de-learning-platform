-- customers: one row per loyalty-card holder (500 rows, loaded from the generated insert script).
CREATE TABLE dbo.customers
(
    customer_id  int           NOT NULL,
    first_name   nvarchar(50)  NOT NULL,
    city         nvarchar(50)  NOT NULL,
    loyalty_tier nvarchar(10)  NOT NULL,
    joined_on    date          NOT NULL,
    CONSTRAINT pk_customers PRIMARY KEY CLUSTERED (customer_id),
    CONSTRAINT ck_customers_loyalty_tier CHECK (loyalty_tier IN (N'None', N'Silver', N'Gold'))
);
