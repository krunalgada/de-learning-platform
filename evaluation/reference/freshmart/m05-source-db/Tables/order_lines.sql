-- order_lines: one row per product in an order (5269 rows).
-- The primary key is the PAIR (order_id, line_no): neither column is unique alone.
CREATE TABLE dbo.order_lines
(
    order_id   int            NOT NULL,
    line_no    int            NOT NULL,
    product_id int            NOT NULL,
    quantity   int            NOT NULL,
    unit_price decimal(10, 2) NOT NULL,
    CONSTRAINT pk_order_lines PRIMARY KEY CLUSTERED (order_id, line_no),
    CONSTRAINT fk_order_lines_orders FOREIGN KEY (order_id) REFERENCES dbo.orders (order_id),
    CONSTRAINT fk_order_lines_products FOREIGN KEY (product_id) REFERENCES dbo.products (product_id),
    CONSTRAINT ck_order_lines_quantity CHECK (quantity > 0),
    CONSTRAINT ck_order_lines_unit_price CHECK (unit_price >= 0)
);
GO

-- A columnstore index stores each column separately and compressed. It makes
-- "add up everything" queries (sales totals, reports) much faster.
CREATE NONCLUSTERED COLUMNSTORE INDEX ncci_order_lines
ON dbo.order_lines (order_id, product_id, quantity, unit_price);
GO

CREATE NONCLUSTERED INDEX ix_order_lines_product_id ON dbo.order_lines (product_id);
