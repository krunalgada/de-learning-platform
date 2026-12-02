-- product_categories: the category tree (12 rows, loaded by Scripts/PostDeployment.sql).
-- Each row points at its parent; the one row with no parent (NULL) is the top of the tree.
CREATE TABLE dbo.product_categories
(
    category_id        int          NOT NULL,
    category_name      nvarchar(50) NOT NULL,
    parent_category_id int          NULL,
    CONSTRAINT pk_product_categories PRIMARY KEY CLUSTERED (category_id),
    CONSTRAINT fk_product_categories_parent FOREIGN KEY (parent_category_id) REFERENCES dbo.product_categories (category_id),
    CONSTRAINT ck_product_categories_not_own_parent CHECK (parent_category_id <> category_id)
);
