-- M12-L09: store one embedding for each piece of feedback. Safe to run twice.
IF COL_LENGTH(N'dbo.delivery_feedback', N'embed_input') IS NULL
    ALTER TABLE dbo.delivery_feedback ADD
        embed_input nvarchar(2200) NULL,
        text_hash   varbinary(32)  NULL,
        embedding   VECTOR(1536)   NULL,
        embedded_at datetime2(0)   NULL;
GO

-- What the model reads: depot, city and the clean text. No rating, no personal data.
UPDATE f
SET embed_input = CONCAT(d.depot_name, N' | ', d.city, N' | ', f.clean_text)
FROM dbo.delivery_feedback AS f
JOIN dbo.depots AS d ON d.depot_id = f.depot_id
WHERE f.embed_input IS NULL;
GO

UPDATE dbo.delivery_feedback
SET text_hash = HASHBYTES('SHA2_256', embed_input)
WHERE text_hash IS NULL;
GO

-- Embeds new and changed rows only. text_hash remembers what was embedded.
CREATE OR ALTER PROCEDURE ai.refresh_feedback_embeddings
    @max_rows int = 500
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE TOP (@max_rows) dbo.delivery_feedback
    SET embedding   = AI_GENERATE_EMBEDDINGS(embed_input USE MODEL embed_model),
        text_hash   = HASHBYTES('SHA2_256', embed_input),
        embedded_at = SYSUTCDATETIME()
    WHERE embed_input IS NOT NULL
      AND (embedding IS NULL OR text_hash <> HASHBYTES('SHA2_256', embed_input));

    SELECT @@ROWCOUNT AS rows_embedded;
END;
GO

EXEC ai.refresh_feedback_embeddings;
GO
