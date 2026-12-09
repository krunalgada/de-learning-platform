-- M12-L02: the schema and the three feedback tables. Safe to run twice.
IF SCHEMA_ID('ai') IS NULL EXEC('CREATE SCHEMA ai');
GO

-- Feedback exactly as it arrived. You fill it with feedback_inbox.sql.
IF OBJECT_ID(N'dbo.feedback_inbox', N'U') IS NULL
CREATE TABLE dbo.feedback_inbox
(
    inbox_id    int           NOT NULL,
    received_at datetime2(0)  NOT NULL,
    payload     nvarchar(max) NOT NULL,
    CONSTRAINT pk_feedback_inbox PRIMARY KEY CLUSTERED (inbox_id)
);
GO

-- The clean feedback.
IF OBJECT_ID(N'dbo.delivery_feedback', N'U') IS NULL
CREATE TABLE dbo.delivery_feedback
(
    feedback_id   int            NOT NULL,
    depot_id      int            NOT NULL,
    rating        smallint       NOT NULL,
    feedback_text nvarchar(2000) NOT NULL,
    channel       nvarchar(10)   NOT NULL,
    tags          json           NULL,
    received_at   datetime2(0)   NOT NULL,
    CONSTRAINT pk_delivery_feedback PRIMARY KEY CLUSTERED (feedback_id),
    CONSTRAINT fk_delivery_feedback_depots FOREIGN KEY (depot_id) REFERENCES dbo.depots (depot_id),
    CONSTRAINT ck_delivery_feedback_rating CHECK (rating BETWEEN 1 AND 5)
);
GO

-- Rows set aside, never silently dropped.
IF OBJECT_ID(N'dbo.feedback_rejects', N'U') IS NULL
CREATE TABLE dbo.feedback_rejects
(
    inbox_id    int           NOT NULL,
    reason      nvarchar(30)  NOT NULL,
    payload     nvarchar(max) NOT NULL,
    resolved_at datetime2(0)  NULL,
    CONSTRAINT pk_feedback_rejects PRIMARY KEY CLUSTERED (inbox_id)
);
GO
