-- M12-L12: find the feedback whose meaning is nearest to a question. Safe to run twice.
CREATE OR ALTER PROCEDURE ai.search_feedback
    @query nvarchar(400),
    @k     int = 5
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @qv VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(@query USE MODEL embed_model) AS VECTOR(1536));

    SELECT TOP (@k) f.feedback_id, d.depot_name, f.rating, f.clean_text,
           VECTOR_DISTANCE('cosine', f.embedding, @qv) AS distance
    FROM dbo.delivery_feedback AS f
    JOIN dbo.depots AS d ON d.depot_id = f.depot_id
    WHERE f.embedding IS NOT NULL
    ORDER BY distance, f.feedback_id;
END;
GO

EXEC ai.search_feedback @query = N'parcel left in the rain';
GO
