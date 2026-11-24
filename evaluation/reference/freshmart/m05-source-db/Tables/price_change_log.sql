-- price_change_log: one row each time a product's price changes.
-- Filled automatically by the trigger tr_products_price_change; nobody inserts here by hand.
CREATE TABLE dbo.price_change_log
(
    change_id  int IDENTITY(1, 1) NOT NULL,
    product_id int                NOT NULL,
    old_price  decimal(10, 2)     NOT NULL,
    new_price  decimal(10, 2)     NOT NULL,
    changed_at datetime2(0)       NOT NULL CONSTRAINT df_price_change_log_changed_at DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT pk_price_change_log PRIMARY KEY CLUSTERED (change_id),
    CONSTRAINT fk_price_change_log_products FOREIGN KEY (product_id) REFERENCES dbo.products (product_id)
);
