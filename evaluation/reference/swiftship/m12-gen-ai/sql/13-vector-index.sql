-- M12-L13: a vector index, then compare approximate search with exact search. Safe to run twice.
-- A vector index needs at least 100 rows that have an embedding.
SELECT COUNT(*) AS rows_with_embedding
FROM dbo.delivery_feedback
WHERE embedding IS NOT NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes
               WHERE object_id = OBJECT_ID(N'dbo.delivery_feedback') AND name = N'vix_delivery_feedback_embedding')
   AND (SELECT COUNT(*) FROM dbo.delivery_feedback WHERE embedding IS NOT NULL) >= 100
    CREATE VECTOR INDEX vix_delivery_feedback_embedding ON dbo.delivery_feedback (embedding)
    WITH (METRIC = 'cosine', TYPE = 'DiskANN');
GO

DECLARE @qv VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(N'parcel left in the rain' USE MODEL embed_model) AS VECTOR(1536));
DECLARE @exact TABLE (feedback_id int NOT NULL PRIMARY KEY, distance float NOT NULL);
DECLARE @approximate TABLE (feedback_id int NOT NULL PRIMARY KEY, distance float NOT NULL);

INSERT INTO @exact (feedback_id, distance)
SELECT TOP (5) feedback_id, VECTOR_DISTANCE('cosine', embedding, @qv) AS distance
FROM dbo.delivery_feedback
WHERE embedding IS NOT NULL
ORDER BY distance, feedback_id;

INSERT INTO @approximate (feedback_id, distance)
SELECT TOP (5) WITH APPROXIMATE t.feedback_id, s.distance
FROM VECTOR_SEARCH(
        TABLE = dbo.delivery_feedback AS t,
        COLUMN = embedding,
        SIMILAR_TO = @qv,
        METRIC = 'cosine'
    ) AS s
ORDER BY s.distance;

SELECT a.feedback_id, f.clean_text, a.distance
FROM @approximate AS a
JOIN dbo.delivery_feedback AS f ON f.feedback_id = a.feedback_id
ORDER BY a.distance;

SELECT COUNT(*) AS found_by_both_out_of_5
FROM @exact AS e
JOIN @approximate AS a ON a.feedback_id = e.feedback_id;
GO
