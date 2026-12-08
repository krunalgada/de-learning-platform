-- M12-L11: cut the catalogue pages into chunks and embed them. Run catalogue_pages.sql first.
-- Safe to run twice.

-- A fallback that cuts the same chunks, in case AI_GENERATE_CHUNKS is not there yet.
CREATE OR ALTER FUNCTION ai.chunk_fixed (@text nvarchar(max), @size int)
RETURNS TABLE
AS
RETURN
    SELECT s.value AS chunk_order,
           SUBSTRING(@text, (s.value - 1) * @size + 1, @size) AS chunk
    FROM GENERATE_SERIES(1, CAST((DATALENGTH(@text) / 2 + @size - 1) / @size AS int), 1) AS s;
GO

CREATE OR ALTER PROCEDURE ai.refresh_catalogue_chunks
    @max_rows int = 200
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    -- A page has changed when its chunks no longer add up to its text.
    DECLARE @changed TABLE (page_id int NOT NULL PRIMARY KEY);

    INSERT INTO @changed (page_id)
    SELECT p.page_id
    FROM dbo.catalogue_pages AS p
    OUTER APPLY
    (
        SELECT STRING_AGG(CAST(c.chunk_text AS nvarchar(max)), N'') WITHIN GROUP (ORDER BY c.chunk_order) AS joined
        FROM dbo.catalogue_chunks AS c
        WHERE c.page_id = p.page_id
    ) AS j
    WHERE j.joined IS NULL
       OR DATALENGTH(j.joined) <> DATALENGTH(p.body)
       OR j.joined COLLATE Latin1_General_100_BIN2 <> p.body COLLATE Latin1_General_100_BIN2;

    BEGIN TRANSACTION;

    DELETE c
    FROM dbo.catalogue_chunks AS c
    JOIN @changed AS x ON x.page_id = c.page_id;

    INSERT INTO dbo.catalogue_chunks (page_id, chunk_order, chunk_text)
    SELECT p.page_id, k.chunk_order, k.chunk
    FROM @changed AS x
    JOIN dbo.catalogue_pages AS p ON p.page_id = x.page_id
    CROSS APPLY AI_GENERATE_CHUNKS(SOURCE = p.body, CHUNK_TYPE = FIXED, CHUNK_SIZE = 500) AS k;

    COMMIT TRANSACTION;

    UPDATE TOP (@max_rows) c
    SET embedding   = AI_GENERATE_EMBEDDINGS(CONCAT(p.title, N': ', c.chunk_text) USE MODEL embed_model),
        embedded_at = SYSUTCDATETIME()
    FROM dbo.catalogue_chunks AS c
    JOIN dbo.catalogue_pages AS p ON p.page_id = c.page_id
    WHERE c.embedding IS NULL;

    SELECT @@ROWCOUNT AS chunks_embedded;
END;
GO

EXEC ai.refresh_catalogue_chunks;
GO

SELECT COUNT(*) AS chunks, COUNT(embedding) AS chunks_with_embedding
FROM dbo.catalogue_chunks;
GO
