-- product_ranges: groups of products that are promoted together (5 rows, loaded by Scripts/PostDeployment.sql).
CREATE TABLE dbo.product_ranges
(
    range_id   int          NOT NULL,
    range_name nvarchar(50) NOT NULL,
    CONSTRAINT pk_product_ranges PRIMARY KEY CLUSTERED (range_id)
);
