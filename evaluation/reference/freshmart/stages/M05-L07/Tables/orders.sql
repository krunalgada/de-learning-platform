-- orders: one row per shopping basket paid at a till (2000 rows).
--
-- This version adds two indexes (the lookup lists at the bottom of the file),
-- so that "all orders for one store" and "all orders for one customer"
-- do not have to read every row. A later lesson slices this table by month,
-- which changes the primary key, so that comes last.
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
    CONSTRAINT pk_orders PRIMARY KEY CLUSTERED (order_id),
    CONSTRAINT fk_orders_stores FOREIGN KEY (store_id) REFERENCES dbo.stores (store_id),
    CONSTRAINT fk_orders_customers FOREIGN KEY (customer_id) REFERENCES dbo.customers (customer_id),
    CONSTRAINT ck_orders_payment_method CHECK (payment_method IN (N'card', N'cash', N'mobile'))
);
GO

CREATE NONCLUSTERED INDEX ix_orders_store_id ON dbo.orders (store_id);
GO

CREATE NONCLUSTERED INDEX ix_orders_customer_id ON dbo.orders (customer_id);
