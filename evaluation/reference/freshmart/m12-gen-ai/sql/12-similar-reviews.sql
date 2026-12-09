-- M12-L12: find the reviews whose meaning is nearest to a question. Safe to run twice.
CREATE OR ALTER PROCEDURE ai.search_reviews
    @query nvarchar(400),
    @k     int = 5
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @qv VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(@query USE MODEL embed_model) AS VECTOR(1536));

    SELECT TOP (@k) r.review_id, p.product_name, r.rating, r.clean_text,
           VECTOR_DISTANCE('cosine', r.embedding, @qv) AS distance
    FROM dbo.product_reviews AS r
    JOIN dbo.products AS p ON p.product_id = r.product_id
    WHERE r.embedding IS NOT NULL
    ORDER BY distance, r.review_id;
END;
GO

EXEC ai.search_reviews @query = N'squashed bananas';
GO
