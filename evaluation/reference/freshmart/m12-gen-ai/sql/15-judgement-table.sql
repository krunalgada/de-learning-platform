-- M12-L15: the answer key table. Safe to run twice.
IF OBJECT_ID(N'dbo.search_judgements', N'U') IS NULL
CREATE TABLE dbo.search_judgements
(
    query_id   int           NOT NULL,
    query_text nvarchar(200) NOT NULL,
    review_id  int           NOT NULL,
    CONSTRAINT pk_search_judgements PRIMARY KEY CLUSTERED (query_id, review_id)
);
GO
