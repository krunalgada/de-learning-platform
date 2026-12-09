-- M12-L11: tables for the catalogue pages and their chunks. Safe to run twice.
IF OBJECT_ID(N'dbo.catalogue_pages', N'U') IS NULL
CREATE TABLE dbo.catalogue_pages
(
    page_id int           NOT NULL,
    title   nvarchar(100) NOT NULL,
    body    nvarchar(max) NOT NULL,
    CONSTRAINT pk_catalogue_pages PRIMARY KEY CLUSTERED (page_id)
);
GO

IF OBJECT_ID(N'dbo.catalogue_chunks', N'U') IS NULL
CREATE TABLE dbo.catalogue_chunks
(
    chunk_id    int IDENTITY(1, 1) NOT NULL,
    page_id     int                NOT NULL,
    chunk_order int                NOT NULL,
    chunk_text  nvarchar(600)      NOT NULL,
    embedding   VECTOR(1536)       NULL,
    embedded_at datetime2(0)       NULL,
    CONSTRAINT pk_catalogue_chunks PRIMARY KEY CLUSTERED (chunk_id),
    CONSTRAINT fk_catalogue_chunks_pages FOREIGN KEY (page_id) REFERENCES dbo.catalogue_pages (page_id)
);
GO
