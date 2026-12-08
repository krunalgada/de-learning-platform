-- M12-L09: store one embedding for each review. Safe to run twice.
IF COL_LENGTH(N'dbo.product_reviews', N'embed_input') IS NULL
    ALTER TABLE dbo.product_reviews ADD
        embed_input nvarchar(2200) NULL,
        text_hash   varbinary(32)  NULL,
        embedding   VECTOR(1536)   NULL,
        embedded_at datetime2(0)   NULL;
GO

-- What the model reads: product, category and the clean text. No rating, no personal data.
UPDATE r
SET embed_input = CONCAT(p.product_name, N' | ', p.category, N' | ', r.clean_text)
FROM dbo.product_reviews AS r
JOIN dbo.products AS p ON p.product_id = r.product_id
WHERE r.embed_input IS NULL;
GO

UPDATE dbo.product_reviews
SET text_hash = HASHBYTES('SHA2_256', embed_input)
WHERE text_hash IS NULL;
GO

-- Embeds new and changed rows only. text_hash remembers what was embedded.
CREATE OR ALTER PROCEDURE ai.refresh_review_embeddings
    @max_rows int = 500
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE TOP (@max_rows) dbo.product_reviews
    SET embedding   = AI_GENERATE_EMBEDDINGS(embed_input USE MODEL embed_model),
        text_hash   = HASHBYTES('SHA2_256', embed_input),
        embedded_at = SYSUTCDATETIME()
    WHERE embed_input IS NOT NULL
      AND (embedding IS NULL OR text_hash <> HASHBYTES('SHA2_256', embed_input));

    SELECT @@ROWCOUNT AS rows_embedded;
END;
GO

EXEC ai.refresh_review_embeddings;
GO
