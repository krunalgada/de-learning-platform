-- M12-L05: a full-text catalog and index on the clean feedback text. Safe to run twice.
IF NOT EXISTS (SELECT 1 FROM sys.fulltext_catalogs WHERE name = N'ft_swiftship')
    CREATE FULLTEXT CATALOG ft_swiftship;
GO

IF NOT EXISTS (SELECT 1 FROM sys.fulltext_indexes WHERE object_id = OBJECT_ID(N'dbo.delivery_feedback'))
    CREATE FULLTEXT INDEX ON dbo.delivery_feedback (clean_text)
        KEY INDEX pk_delivery_feedback ON ft_swiftship
        WITH CHANGE_TRACKING AUTO;
GO

-- Status 0 means idle. The index is ready when rows_indexed matches your row count.
SELECT OBJECTPROPERTYEX(OBJECT_ID(N'dbo.delivery_feedback'), 'TableFulltextPopulateStatus') AS populate_status,
       OBJECTPROPERTYEX(OBJECT_ID(N'dbo.delivery_feedback'), 'TableFulltextItemCount') AS rows_indexed;
GO
