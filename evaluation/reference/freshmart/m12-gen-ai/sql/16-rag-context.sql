-- M12-L16: find the right catalogue chunks and build the messages for a chat model. Safe to run twice.
CREATE OR ALTER PROCEDURE ai.get_catalogue_context
    @question  nvarchar(400),
    @messages  nvarchar(max) OUTPUT,
    @chunk_ids nvarchar(200) = NULL OUTPUT
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @qv VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(@question USE MODEL embed_model) AS VECTOR(1536));
    DECLARE @best TABLE (chunk_id int NOT NULL, title nvarchar(100), chunk_text nvarchar(600), distance float);

    INSERT INTO @best (chunk_id, title, chunk_text, distance)
    SELECT TOP (3) c.chunk_id, p.title, c.chunk_text, VECTOR_DISTANCE('cosine', c.embedding, @qv) AS distance
    FROM dbo.catalogue_chunks AS c
    JOIN dbo.catalogue_pages AS p ON p.page_id = c.page_id
    WHERE c.embedding IS NOT NULL
    ORDER BY distance, c.chunk_id;

    DECLARE @pages nvarchar(max) =
        (SELECT title, chunk_text AS [text] FROM @best ORDER BY distance FOR JSON PATH);

    SET @chunk_ids =
        (SELECT STRING_AGG(CAST(chunk_id AS nvarchar(10)), N',') WITHIN GROUP (ORDER BY distance) FROM @best);

    DECLARE @rules nvarchar(1000) = CONCAT(
        N'You answer questions from FreshMart shoppers. Answer only from the pages given. ',
        N'Name the page titles you used. ',
        N'If the pages do not answer the question, say exactly: I don''t know from the catalogue');

    SET @messages = JSON_ARRAY(
        JSON_OBJECT('role': 'system', 'content': @rules),
        JSON_OBJECT('role': 'user', 'content': CONCAT(N'Question: ', @question, NCHAR(10), N'Pages (JSON): ', @pages)));
END;
GO

DECLARE @m nvarchar(max);
EXEC ai.get_catalogue_context @question = N'Can I return an opened item?', @messages = @m OUTPUT;
SELECT @m AS messages_for_the_model;
GO
