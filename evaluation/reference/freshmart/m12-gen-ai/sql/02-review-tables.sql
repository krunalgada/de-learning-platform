-- M12-L02: the schema and the three review tables. Safe to run twice.
IF SCHEMA_ID('ai') IS NULL EXEC('CREATE SCHEMA ai');
GO

-- Reviews exactly as they arrived. You fill it with review_inbox.sql.
IF OBJECT_ID(N'dbo.review_inbox', N'U') IS NULL
CREATE TABLE dbo.review_inbox
(
    inbox_id    int           NOT NULL,
    received_at datetime2(0)  NOT NULL,
    payload     nvarchar(max) NOT NULL,
    CONSTRAINT pk_review_inbox PRIMARY KEY CLUSTERED (inbox_id)
);
GO

-- The clean reviews.
IF OBJECT_ID(N'dbo.product_reviews', N'U') IS NULL
CREATE TABLE dbo.product_reviews
(
    review_id   int            NOT NULL,
    product_id  int            NOT NULL,
    store_id    int            NOT NULL,
    rating      smallint       NOT NULL,
    review_text nvarchar(2000) NOT NULL,
    channel     nvarchar(10)   NOT NULL,
    tags        json           NULL,
    received_at datetime2(0)   NOT NULL,
    CONSTRAINT pk_product_reviews PRIMARY KEY CLUSTERED (review_id),
    CONSTRAINT fk_product_reviews_products FOREIGN KEY (product_id) REFERENCES dbo.products (product_id),
    CONSTRAINT fk_product_reviews_stores FOREIGN KEY (store_id) REFERENCES dbo.stores (store_id),
    CONSTRAINT ck_product_reviews_rating CHECK (rating BETWEEN 1 AND 5)
);
GO

-- Rows set aside, never silently dropped.
IF OBJECT_ID(N'dbo.review_rejects', N'U') IS NULL
CREATE TABLE dbo.review_rejects
(
    inbox_id    int           NOT NULL,
    reason      nvarchar(30)  NOT NULL,
    payload     nvarchar(max) NOT NULL,
    resolved_at datetime2(0)  NULL,
    CONSTRAINT pk_review_rejects PRIMARY KEY CLUSTERED (inbox_id)
);
GO
