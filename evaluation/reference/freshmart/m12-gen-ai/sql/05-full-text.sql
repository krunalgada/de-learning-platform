-- M12-L05: a full-text catalog and index on the clean review text. Safe to run twice.
IF NOT EXISTS (SELECT 1 FROM sys.fulltext_catalogs WHERE name = N'ft_freshmart')
    CREATE FULLTEXT CATALOG ft_freshmart;
GO

IF NOT EXISTS (SELECT 1 FROM sys.fulltext_indexes WHERE object_id = OBJECT_ID(N'dbo.product_reviews'))
    CREATE FULLTEXT INDEX ON dbo.product_reviews (clean_text)
        KEY INDEX pk_product_reviews ON ft_freshmart
        WITH CHANGE_TRACKING AUTO;
GO

-- 0 means the index has finished filling. Run this line again until it does.
SELECT FULLTEXTCATALOGPROPERTY(N'ft_freshmart', 'PopulateStatus') AS populate_status;
GO
