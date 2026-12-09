-- M12-L14: join keyword search and meaning search with reciprocal rank fusion. Safe to run twice.
-- First by hand: two lists of five review ids, each in its own order. Score = sum of 1 / (60 + place).
SELECT v.review_id,
       CAST(SUM(1.0 / (60 + v.place)) AS decimal(6, 4)) AS score
FROM (VALUES
    ('keyword', 12, 1), ('keyword', 47, 2), ('keyword', 5, 3), ('keyword', 88, 4), ('keyword', 23, 5),
    ('vector', 47, 1), ('vector', 91, 2), ('vector', 12, 3), ('vector', 30, 4), ('vector', 5, 5)
) AS v (list_name, review_id, place)
GROUP BY v.review_id
ORDER BY SUM(1.0 / (60 + v.place)) DESC, v.review_id;
GO

CREATE OR ALTER PROCEDURE ai.hybrid_search_reviews
    @query      nvarchar(400),
    @k          int = 5,
    @candidates int = 50
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @qv VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(@query USE MODEL embed_model) AS VECTOR(1536));

    WITH keyword AS
    (
        SELECT f.[KEY] AS review_id,
               ROW_NUMBER() OVER (ORDER BY f.[RANK] DESC, f.[KEY]) AS place
        FROM FREETEXTTABLE(dbo.product_reviews, clean_text, @query, @candidates) AS f
    ),
    nearest AS
    (
        SELECT TOP (@candidates) review_id, VECTOR_DISTANCE('cosine', embedding, @qv) AS distance
        FROM dbo.product_reviews
        WHERE embedding IS NOT NULL
        ORDER BY distance, review_id
    ),
    meaning AS
    (
        SELECT review_id, ROW_NUMBER() OVER (ORDER BY distance, review_id) AS place
        FROM nearest
    ),
    fused AS
    (
        SELECT COALESCE(k.review_id, m.review_id) AS review_id,
               COALESCE(1.0 / (60 + k.place), 0) + COALESCE(1.0 / (60 + m.place), 0) AS score
        FROM keyword AS k
        FULL OUTER JOIN meaning AS m ON m.review_id = k.review_id
    )
    SELECT TOP (@k) r.review_id, p.product_name, r.rating, r.clean_text,
           CAST(f.score AS decimal(6, 4)) AS score
    FROM fused AS f
    JOIN dbo.product_reviews AS r ON r.review_id = f.review_id
    JOIN dbo.products AS p ON p.product_id = r.product_id
    ORDER BY f.score DESC, r.review_id;
END;
GO

EXEC ai.hybrid_search_reviews @query = N'squashed bananas';
GO
