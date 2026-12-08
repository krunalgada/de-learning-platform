-- M12-L14: join keyword search and meaning search with reciprocal rank fusion. Safe to run twice.
-- First by hand: two lists of five feedback ids, each in its own order. Score = sum of 1 / (60 + place).
SELECT v.feedback_id,
       CAST(SUM(1.0 / (60 + v.place)) AS decimal(6, 4)) AS score
FROM (VALUES
    ('keyword', 31, 1), ('keyword', 8, 2), ('keyword', 64, 3), ('keyword', 19, 4), ('keyword', 2, 5),
    ('vector', 8, 1), ('vector', 55, 2), ('vector', 2, 3), ('vector', 31, 4), ('vector', 70, 5)
) AS v (list_name, feedback_id, place)
GROUP BY v.feedback_id
ORDER BY SUM(1.0 / (60 + v.place)) DESC, v.feedback_id;
GO

CREATE OR ALTER PROCEDURE ai.hybrid_search_feedback
    @query      nvarchar(400),
    @k          int = 5,
    @candidates int = 50
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @qv VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(@query USE MODEL embed_model) AS VECTOR(1536));

    WITH keyword AS
    (
        SELECT t.[KEY] AS feedback_id,
               ROW_NUMBER() OVER (ORDER BY t.[RANK] DESC, t.[KEY]) AS place
        FROM FREETEXTTABLE(dbo.delivery_feedback, clean_text, @query, @candidates) AS t
    ),
    nearest AS
    (
        SELECT TOP (@candidates) feedback_id, VECTOR_DISTANCE('cosine', embedding, @qv) AS distance
        FROM dbo.delivery_feedback
        WHERE embedding IS NOT NULL
        ORDER BY distance, feedback_id
    ),
    meaning AS
    (
        SELECT feedback_id, ROW_NUMBER() OVER (ORDER BY distance, feedback_id) AS place
        FROM nearest
    ),
    fused AS
    (
        SELECT COALESCE(k.feedback_id, m.feedback_id) AS feedback_id,
               COALESCE(1.0 / (60 + k.place), 0) + COALESCE(1.0 / (60 + m.place), 0) AS score
        FROM keyword AS k
        FULL OUTER JOIN meaning AS m ON m.feedback_id = k.feedback_id
    )
    SELECT TOP (@k) f.feedback_id, d.depot_name, f.rating, f.clean_text,
           CAST(s.score AS decimal(6, 4)) AS score
    FROM fused AS s
    JOIN dbo.delivery_feedback AS f ON f.feedback_id = s.feedback_id
    JOIN dbo.depots AS d ON d.depot_id = f.depot_id
    ORDER BY s.score DESC, f.feedback_id;
END;
GO

EXEC ai.hybrid_search_feedback @query = N'parcel left in the rain';
GO
