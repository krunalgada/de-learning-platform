-- M12-L05: a full-text catalog and index on the clean feedback text. Safe to run twice.
IF NOT EXISTS (SELECT 1 FROM sys.fulltext_catalogs WHERE name = N'ft_swiftship')
    CREATE FULLTEXT CATALOG ft_swiftship;
GO

IF NOT EXISTS (SELECT 1 FROM sys.fulltext_indexes WHERE object_id = OBJECT_ID(N'dbo.delivery_feedback'))
    CREATE FULLTEXT INDEX ON dbo.delivery_feedback (clean_text)
        KEY INDEX pk_delivery_feedback ON ft_swiftship
        WITH CHANGE_TRACKING AUTO;
GO

-- 0 means the index has finished filling. Run this line again until it does.
SELECT FULLTEXTCATALOGPROPERTY(N'ft_swiftship', 'PopulateStatus') AS populate_status;
GO
