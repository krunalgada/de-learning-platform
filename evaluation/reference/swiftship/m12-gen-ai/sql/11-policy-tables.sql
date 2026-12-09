-- M12-L11: tables for the policy pages and their chunks. Safe to run twice.
IF OBJECT_ID(N'dbo.policy_pages', N'U') IS NULL
CREATE TABLE dbo.policy_pages
(
    page_id int           NOT NULL,
    title   nvarchar(100) NOT NULL,
    body    nvarchar(max) NOT NULL,
    CONSTRAINT pk_policy_pages PRIMARY KEY CLUSTERED (page_id)
);
GO

IF OBJECT_ID(N'dbo.policy_chunks', N'U') IS NULL
CREATE TABLE dbo.policy_chunks
(
    chunk_id    int IDENTITY(1, 1) NOT NULL,
    page_id     int                NOT NULL,
    chunk_order int                NOT NULL,
    chunk_text  nvarchar(600)      NOT NULL,
    embedding   VECTOR(1536)       NULL,
    embedded_at datetime2(0)       NULL,
    CONSTRAINT pk_policy_chunks PRIMARY KEY CLUSTERED (chunk_id),
    CONSTRAINT fk_policy_chunks_pages FOREIGN KEY (page_id) REFERENCES dbo.policy_pages (page_id)
);
GO
