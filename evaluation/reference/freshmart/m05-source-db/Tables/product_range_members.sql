-- product_range_members: which product is in which range (34 rows, loaded by Scripts/PostDeployment.sql).
-- A product can be in more than one range, so this is a many-to-many link table.
CREATE TABLE dbo.product_range_members
(
    range_id   int NOT NULL,
    product_id int NOT NULL,
    CONSTRAINT pk_product_range_members PRIMARY KEY CLUSTERED (range_id, product_id),
    CONSTRAINT fk_product_range_members_range FOREIGN KEY (range_id) REFERENCES dbo.product_ranges (range_id),
    CONSTRAINT fk_product_range_members_product FOREIGN KEY (product_id) REFERENCES dbo.products (product_id)
);
