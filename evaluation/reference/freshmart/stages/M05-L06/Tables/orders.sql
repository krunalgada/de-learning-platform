-- orders: one row per shopping basket paid at a till (2000 rows).
-- This is the first version of the table: keys and rules only. Later lessons add
-- indexes and slice the table by month.
-- order_id alone is the primary key, so order_lines can point at it with a foreign key.
CREATE TABLE dbo.orders
(
    order_id       int          NOT NULL,
    -- order_no: friendly number handed out by the sequence; an insert can leave it out.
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
