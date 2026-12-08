-- M12-L15: how good and how fast is each kind of search? Run feedback_judgements.sql first.
-- Changes no table: the results live only while the script runs.
SET NOCOUNT ON;

DECLARE @found TABLE (feedback_id int NOT NULL);
DECLARE @exact TABLE (feedback_id int, depot_name nvarchar(100), rating smallint, clean_text nvarchar(2000), distance float);
DECLARE @hybrid TABLE (feedback_id int, depot_name nvarchar(100), rating smallint, clean_text nvarchar(2000), score decimal(6, 4));
DECLARE @results TABLE (query_id int, method nvarchar(20), found int, milliseconds decimal(10, 1));

DECLARE @query_id int = (SELECT MIN(query_id) FROM dbo.feedback_judgements);
DECLARE @query_text nvarchar(200);
DECLARE @started datetime2(7);
DECLARE @qv VECTOR(1536);

WHILE @query_id IS NOT NULL
BEGIN
    SET @query_text = (SELECT TOP (1) query_text FROM dbo.feedback_judgements WHERE query_id = @query_id);

    -- 1. keyword
    DELETE FROM @found;
    SET @started = SYSUTCDATETIME();
    INSERT INTO @found (feedback_id)
    SELECT TOP (10) t.[KEY]
    FROM FREETEXTTABLE(dbo.delivery_feedback, clean_text, @query_text, 10) AS t
    ORDER BY t.[RANK] DESC, t.[KEY];
    INSERT INTO @results
    SELECT @query_id, N'1 keyword', COUNT(j.feedback_id), DATEDIFF_BIG(microsecond, @started, SYSUTCDATETIME()) / 1000.0
    FROM @found AS f
    LEFT JOIN dbo.feedback_judgements AS j ON j.query_id = @query_id AND j.feedback_id = f.feedback_id;

    -- 2. exact vector (the time includes embedding the question, as in the next two)
    DELETE FROM @exact;
    SET @started = SYSUTCDATETIME();
    INSERT INTO @exact EXEC ai.search_feedback @query = @query_text, @k = 10;
    INSERT INTO @results
    SELECT @query_id, N'2 exact vector', COUNT(j.feedback_id), DATEDIFF_BIG(microsecond, @started, SYSUTCDATETIME()) / 1000.0
    FROM @exact AS f
    LEFT JOIN dbo.feedback_judgements AS j ON j.query_id = @query_id AND j.feedback_id = f.feedback_id;

    -- 3. approximate vector
    DELETE FROM @found;
    SET @started = SYSUTCDATETIME();
    SET @qv = CAST(AI_GENERATE_EMBEDDINGS(@query_text USE MODEL embed_model) AS VECTOR(1536));
    INSERT INTO @found (feedback_id)
    SELECT TOP (10) WITH APPROXIMATE t.feedback_id
    FROM VECTOR_SEARCH(
            TABLE = dbo.delivery_feedback AS t,
            COLUMN = embedding,
            SIMILAR_TO = @qv,
            METRIC = 'cosine'
        ) AS s
    ORDER BY s.distance;
    INSERT INTO @results
    SELECT @query_id, N'3 approximate vector', COUNT(j.feedback_id), DATEDIFF_BIG(microsecond, @started, SYSUTCDATETIME()) / 1000.0
    FROM @found AS f
    LEFT JOIN dbo.feedback_judgements AS j ON j.query_id = @query_id AND j.feedback_id = f.feedback_id;

    -- 4. hybrid
    DELETE FROM @hybrid;
    SET @started = SYSUTCDATETIME();
    INSERT INTO @hybrid EXEC ai.hybrid_search_feedback @query = @query_text, @k = 10;
    INSERT INTO @results
    SELECT @query_id, N'4 hybrid', COUNT(j.feedback_id), DATEDIFF_BIG(microsecond, @started, SYSUTCDATETIME()) / 1000.0
    FROM @hybrid AS f
    LEFT JOIN dbo.feedback_judgements AS j ON j.query_id = @query_id AND j.feedback_id = f.feedback_id;

    SET @query_id = (SELECT MIN(query_id) FROM dbo.feedback_judgements WHERE query_id > @query_id);
END;

-- recall@10 = found in the top 10, divided by all the feedback that should be found.
SELECT r.query_id, k.query_text, r.method, r.found AS found_in_top_10, k.relevant_count,
       CAST(r.found * 1.0 / k.relevant_count AS decimal(5, 3)) AS recall_at_10,
       r.milliseconds
FROM @results AS r
JOIN
(
    SELECT query_id, query_text, COUNT(*) AS relevant_count
    FROM dbo.feedback_judgements
    GROUP BY query_id, query_text
) AS k ON k.query_id = r.query_id
ORDER BY r.query_id, r.method;

SELECT method, SUM(found) AS found_out_of_50, CAST(AVG(milliseconds) AS decimal(10, 1)) AS average_milliseconds
FROM @results
GROUP BY method
ORDER BY method;
GO
