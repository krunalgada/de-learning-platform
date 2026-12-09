-- M12-L13: a vector index, then compare approximate search with exact search. Safe to run twice.
-- A vector index needs at least 100 rows that have an embedding.
SELECT COUNT(*) AS rows_with_embedding
FROM dbo.product_reviews
WHERE embedding IS NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE object_id = OBJECT_ID(N'dbo.product_reviews') AND name = N'vix_product_reviews_embedding')
   AND (SELECT COUNT(*) FROM dbo.product_reviews WHERE embedding IS NOT NULL) >= 100
    CREATE VECTOR INDEX vix_product_reviews_embedding ON dbo.product_reviews (embedding)
    WITH (METRIC = 'cosine', TYPE = 'DiskANN');
GO

DECLARE @qv VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(N'squashed bananas' USE MODEL embed_model) AS VECTOR(1536));
DECLARE @exact TABLE (review_id int NOT NULL PRIMARY KEY, distance float NOT NULL);
DECLARE @approximate TABLE (review_id int NOT NULL PRIMARY KEY, distance float NOT NULL);

INSERT INTO @exact (review_id, distance)
SELECT TOP (5) review_id, VECTOR_DISTANCE('cosine', embedding, @qv) AS distance
FROM dbo.product_reviews
WHERE embedding IS NOT NULL
ORDER BY distance, review_id;

INSERT INTO @approximate (review_id, distance)
SELECT TOP (5) WITH APPROXIMATE t.review_id, s.distance
FROM VECTOR_SEARCH(
        TABLE = dbo.product_reviews AS t,
        COLUMN = embedding,
        SIMILAR_TO = @qv,
        METRIC = 'cosine'
    ) AS s
ORDER BY s.distance;

SELECT a.review_id, r.clean_text, a.distance
FROM @approximate AS a
JOIN dbo.product_reviews AS r ON r.review_id = a.review_id
ORDER BY a.distance;

SELECT COUNT(*) AS found_by_both_out_of_5
FROM @exact AS e
JOIN @approximate AS a ON a.review_id = e.review_id;
GO
