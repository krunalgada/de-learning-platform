-- products: one row per product on sale (120 rows, loaded by Scripts/PostDeployment.sql).
-- This is the first version of the table: plain columns only. A later lesson adds more.
-- is_active = 0 means retired, but retired products still appear in old order lines.
CREATE TABLE dbo.products
(
    product_id   int            NOT NULL,
    product_name nvarchar(100)  NOT NULL,
    category     nvarchar(30)   NOT NULL,
    unit_price   decimal(10, 2) NOT NULL,
    is_active    bit            NOT NULL CONSTRAINT df_products_is_active DEFAULT (1),
    CONSTRAINT pk_products PRIMARY KEY CLUSTERED (product_id),
    CONSTRAINT ck_products_category CHECK (category IN (N'Fruit', N'Vegetables', N'Dairy', N'Bakery', N'Drinks', N'Household')),
    CONSTRAINT ck_products_unit_price CHECK (unit_price >= 0)
);
