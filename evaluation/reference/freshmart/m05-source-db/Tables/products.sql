-- products: one row per product on sale (120 rows, loaded by Scripts/PostDeployment.sql).
-- is_active = 0 means retired, but retired products still appear in old order lines.
CREATE TABLE dbo.products
(
    product_id   int            NOT NULL,
    product_name nvarchar(100)  NOT NULL,
    category     nvarchar(30)   NOT NULL,
    unit_price   decimal(10, 2) NOT NULL,
    is_active    bit            NOT NULL CONSTRAINT df_products_is_active DEFAULT (1),
    -- attributes: optional extra facts as JSON text, for example {"origin":"Spain","organic":true}
    attributes   nvarchar(max)  NULL,
    -- origin: a computed column that reads one value out of the JSON, so we can index it.
    -- CAST keeps it short enough for an index key (JSON_VALUE alone can be 4000 characters).
    origin       AS CAST(JSON_VALUE(attributes, '$.origin') AS nvarchar(100)),
    CONSTRAINT pk_products PRIMARY KEY CLUSTERED (product_id),
    CONSTRAINT ck_products_category CHECK (category IN (N'Fruit', N'Vegetables', N'Dairy', N'Bakery', N'Drinks', N'Household')),
    CONSTRAINT ck_products_unit_price CHECK (unit_price >= 0),
    -- Reject text that is not valid JSON (a NULL attributes value is allowed).
    CONSTRAINT ck_products_attributes_json CHECK (ISJSON(attributes) = 1)
);
GO

-- Fast lookups such as: WHERE origin = N'Spain'
CREATE NONCLUSTERED INDEX ix_products_origin ON dbo.products (origin);
