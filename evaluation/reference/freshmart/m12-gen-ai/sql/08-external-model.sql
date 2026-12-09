-- M12-L08: let the database call the embedding model as itself. No key anywhere. Safe to run twice.
-- First replace <your-openai-resource> (all places) with your Azure OpenAI resource name.
IF NOT EXISTS (SELECT 1 FROM sys.symmetric_keys WHERE name = N'##MS_DatabaseMasterKey##')
    CREATE MASTER KEY;
GO

IF NOT EXISTS (SELECT 1 FROM sys.database_scoped_credentials WHERE name = N'https://<your-openai-resource>.openai.azure.com/')
    CREATE DATABASE SCOPED CREDENTIAL [https://<your-openai-resource>.openai.azure.com/]
    WITH IDENTITY = 'Managed Identity', SECRET = '{"resourceid":"https://cognitiveservices.azure.com"}';
GO

IF NOT EXISTS (SELECT 1 FROM sys.external_models WHERE name = N'embed_model')
    CREATE EXTERNAL MODEL embed_model
    WITH
    (
        LOCATION = 'https://<your-openai-resource>.openai.azure.com/openai/deployments/embed/embeddings?api-version=2024-10-21',
        API_FORMAT = 'Azure OpenAI',
        MODEL_TYPE = EMBEDDINGS,
        MODEL = 'text-embedding-3-small',
        CREDENTIAL = [https://<your-openai-resource>.openai.azure.com/],
        -- If the model says "too many requests", the database waits and tries again.
        PARAMETERS = '{"sql_rest_options":{"retry_count":10}}'
    );
GO

-- One test call. The length of the vector comes out at about 1.0.
DECLARE @v VECTOR(1536) = CAST(AI_GENERATE_EMBEDDINGS(N'bruised pears' USE MODEL embed_model) AS VECTOR(1536));
SELECT VECTOR_NORM(@v, 'norm2') AS length_of_vector;
GO
