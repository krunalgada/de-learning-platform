-- customers: one row per customer account (400 rows).
CREATE TABLE dbo.customers
(
    customer_id  int           NOT NULL,
    first_name   nvarchar(50)  NOT NULL,
    city         nvarchar(50)  NOT NULL,
    account_type nvarchar(10)  NOT NULL,
    joined_on    date          NOT NULL,
    CONSTRAINT pk_customers PRIMARY KEY CLUSTERED (customer_id),
    CONSTRAINT ck_customers_account_type CHECK (account_type IN (N'personal', N'business'))
);
