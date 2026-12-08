-- M12-L02: move the inbox into clean rows. Run feedback_inbox.sql first. Safe to run twice.
CREATE OR ALTER PROCEDURE ai.load_feedback
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @new TABLE
    (
        inbox_id      int            NOT NULL PRIMARY KEY,
        received_at   datetime2(0)   NOT NULL,
        payload       nvarchar(max)  NOT NULL,
        is_json       bit            NOT NULL,
        depot         nvarchar(100)  NULL,
        rating        int            NULL,
        feedback_text nvarchar(2000) NULL,
        channel       nvarchar(10)   NULL,
        tags          nvarchar(max)  NULL
    );

    -- Only rows not seen before. The CASE keeps broken JSON away from the JSON functions.
    INSERT INTO @new (inbox_id, received_at, payload, is_json, depot, rating, feedback_text, channel, tags)
    SELECT i.inbox_id, i.received_at, i.payload, ISJSON(i.payload),
           JSON_VALUE(j.doc, '$.depot'), f.rating, f.feedback_text, f.channel,
           JSON_QUERY(j.doc, '$.tags')
    FROM dbo.feedback_inbox AS i
    CROSS APPLY (SELECT CASE WHEN ISJSON(i.payload) = 1 THEN i.payload END AS doc) AS j
    OUTER APPLY OPENJSON(j.doc)
        WITH (rating int, feedback_text nvarchar(2000) '$.text', channel nvarchar(10)) AS f
    WHERE NOT EXISTS (SELECT 1 FROM dbo.delivery_feedback AS d WHERE d.feedback_id = i.inbox_id)
      AND NOT EXISTS (SELECT 1 FROM dbo.feedback_rejects AS x WHERE x.inbox_id = i.inbox_id);

    BEGIN TRANSACTION;

    INSERT INTO dbo.feedback_rejects (inbox_id, reason, payload)
    SELECT n.inbox_id,
           CASE
               WHEN n.is_json = 0 THEN N'not json'
               WHEN n.rating IS NULL OR n.rating NOT BETWEEN 1 AND 5 THEN N'bad rating'
               ELSE N'unknown depot'
           END,
           n.payload
    FROM @new AS n
    WHERE n.is_json = 0
       OR n.rating IS NULL
       OR n.rating NOT BETWEEN 1 AND 5
       OR NOT EXISTS (SELECT 1 FROM dbo.depots AS d WHERE d.depot_name = n.depot);

    DECLARE @rejected int = @@ROWCOUNT;

    INSERT INTO dbo.delivery_feedback (feedback_id, depot_id, rating, feedback_text, channel, tags, received_at)
    SELECT n.inbox_id, d.depot_id, n.rating, n.feedback_text, n.channel, n.tags, n.received_at
    FROM @new AS n
    JOIN dbo.depots AS d ON d.depot_name = n.depot
    WHERE n.is_json = 1 AND n.rating BETWEEN 1 AND 5;

    DECLARE @loaded int = @@ROWCOUNT;

    COMMIT TRANSACTION;

    SELECT @loaded AS rows_loaded, @rejected AS rows_set_aside;
END;
GO

EXEC ai.load_feedback;
GO
