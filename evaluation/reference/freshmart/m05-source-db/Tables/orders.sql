-- orders: one row per shopping basket paid at a till (2000 rows), sliced by month on order_ts.
--
-- Why the key looks odd: a partitioned table's clustered index must contain the
-- partitioning column (order_ts). So the primary key is (order_id, order_ts) and
-- is stored on the month scheme. order_lines still needs to point at order_id
-- alone, and a foreign key can only point at a unique key, so we add a second
-- UNIQUE constraint on order_id by itself, stored on [PRIMARY] (not sliced).
CREATE TABLE dbo.orders
(
    order_id       int          NOT NULL,
    -- order_no: friendly number from the sequence; the generated inserts leave it out.
    order_no       int          NOT NULL CONSTRAINT df_orders_order_no DEFAULT (NEXT VALUE FOR dbo.seq_order_no),
    store_id       int          NOT NULL,
    -- NULL customer_id = a walk-in shopper with no loyalty card.
    customer_id    int          NULL,
    order_ts       datetime2(0) NOT NULL,
    payment_method nvarchar(10) NOT NULL,
    CONSTRAINT pk_orders PRIMARY KEY CLUSTERED (order_id, order_ts) ON ps_orders_month (order_ts),
    CONSTRAINT uq_orders_order_id UNIQUE NONCLUSTERED (order_id) ON [PRIMARY],
    CONSTRAINT fk_orders_stores FOREIGN KEY (store_id) REFERENCES dbo.stores (store_id),
    CONSTRAINT fk_orders_customers FOREIGN KEY (customer_id) REFERENCES dbo.customers (customer_id),
    CONSTRAINT ck_orders_payment_method CHECK (payment_method IN (N'card', N'cash', N'mobile'))
) ON ps_orders_month (order_ts);
GO

CREATE NONCLUSTERED INDEX ix_orders_store_id ON dbo.orders (store_id) ON [PRIMARY];
GO

CREATE NONCLUSTERED INDEX ix_orders_customer_id ON dbo.orders (customer_id) ON [PRIMARY];
