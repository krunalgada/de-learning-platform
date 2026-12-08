-- M12-L15: the answer key table. Safe to run twice.
IF OBJECT_ID(N'dbo.feedback_judgements', N'U') IS NULL
CREATE TABLE dbo.feedback_judgements
(
    query_id    int           NOT NULL,
    query_text  nvarchar(200) NOT NULL,
    feedback_id int           NOT NULL,
    CONSTRAINT pk_feedback_judgements PRIMARY KEY CLUSTERED (query_id, feedback_id)
);
GO
