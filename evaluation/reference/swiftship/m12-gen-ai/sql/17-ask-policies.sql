-- M12-L17: send the messages to the chat model, handle the answer, and log every call. Safe to run twice.
-- First replace <your-openai-resource> (both places) with your Azure OpenAI resource name.
IF OBJECT_ID(N'ai.rag_log', N'U') IS NULL
CREATE TABLE ai.rag_log
(
    log_id            int IDENTITY(1, 1) NOT NULL,
    question          nvarchar(400)      NOT NULL,
    chunk_ids         nvarchar(200)      NULL,
    prompt_tokens     int                NULL,
    completion_tokens int                NULL,
    http_code         int                NULL,
    finish_reason     nvarchar(30)       NULL,
    answer            nvarchar(max)      NULL,
    asked_at          datetime2(0)       NOT NULL CONSTRAINT df_rag_log_asked_at DEFAULT (SYSUTCDATETIME()),
    CONSTRAINT pk_rag_log PRIMARY KEY CLUSTERED (log_id)
);
GO

CREATE OR ALTER PROCEDURE ai.ask_policies
    @question nvarchar(400),
    @answer   nvarchar(max) OUTPUT,
    @deployment nvarchar(100) = N'chat'
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @messages nvarchar(max), @chunk_ids nvarchar(200), @response nvarchar(max), @returned int;

    EXEC ai.get_policy_context @question = @question, @messages = @messages OUTPUT, @chunk_ids = @chunk_ids OUTPUT;

    -- max_completion_tokens caps the cost of one answer. Minimal reasoning leaves the cap for the answer.
    DECLARE @payload nvarchar(max) = JSON_OBJECT(
        'model': @deployment,
        'messages': JSON_QUERY(@messages),
        'max_completion_tokens': 300,
        'reasoning_effort': 'minimal');

    EXEC @returned = sys.sp_invoke_external_rest_endpoint
        @url = N'https://<your-openai-resource>.openai.azure.com/openai/v1/chat/completions',
        @method = 'POST',
        @credential = [https://<your-openai-resource>.openai.azure.com/],
        @payload = @payload,
        @timeout = 60,
        @retry_count = 2,
        @response = @response OUTPUT;

    DECLARE @http_code int = JSON_VALUE(@response, '$.response.status.http.code');
    DECLARE @finish nvarchar(30) = JSON_VALUE(@response, '$.result.choices[0].finish_reason');

    SET @answer = CASE
        WHEN @returned <> 0 THEN NULL
        WHEN @finish = N'content_filter' THEN N'The safety filter stopped this answer. Try other words.'
        WHEN @finish = N'length' THEN N'The answer was too long and was cut off. Ask a narrower question.'
        ELSE (SELECT content FROM OPENJSON(@response, '$.result.choices[0].message') WITH (content nvarchar(max)))
    END;

    INSERT INTO ai.rag_log (question, chunk_ids, prompt_tokens, completion_tokens, http_code, finish_reason, answer)
    VALUES (@question, @chunk_ids,
            JSON_VALUE(@response, '$.result.usage.prompt_tokens'),
            JSON_VALUE(@response, '$.result.usage.completion_tokens'),
            @http_code, @finish, @answer);

    IF @returned <> 0
    BEGIN
        DECLARE @problem nvarchar(200) = CONCAT(N'The chat model call failed with HTTP code ', COALESCE(@http_code, @returned), N'.');
        THROW 51000, @problem, 1;
    END;
END;
GO

DECLARE @a nvarchar(max);

EXEC ai.ask_policies @question = N'What happens if my parcel arrives damaged?', @answer = @a OUTPUT;
SELECT @a AS answer_1;

EXEC ai.ask_policies @question = N'Do you deliver on Saturdays?', @answer = @a OUTPUT;
SELECT @a AS answer_2;

EXEC ai.ask_policies @question = N'Can I change the delivery address after booking?', @answer = @a OUTPUT;
SELECT @a AS answer_3;

-- Not in the policies: the model should say it does not know.
EXEC ai.ask_policies @question = N'Can you help me renew my passport?', @answer = @a OUTPUT;
SELECT @a AS answer_4;

SELECT TOP (4) question, chunk_ids, prompt_tokens, completion_tokens, http_code, finish_reason, asked_at
FROM ai.rag_log
ORDER BY log_id DESC;
GO
