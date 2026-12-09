-- M12-L02: move the inbox into clean rows. Run review_inbox.sql first. Safe to run twice.
CREATE OR ALTER PROCEDURE ai.load_reviews
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @new TABLE
    (
        inbox_id    int            NOT NULL PRIMARY KEY,
        received_at datetime2(0)   NOT NULL,
        payload     nvarchar(max)  NOT NULL,
        is_json     bit            NOT NULL,
        store_id    int            NULL,
        product     nvarchar(100)  NULL,
        rating      int            NULL,
        review_text nvarchar(2000) NULL,
        channel     nvarchar(10)   NULL,
        tags        nvarchar(max)  NULL
    );

    -- Only rows not seen before. The CASE keeps broken JSON away from the JSON functions.
    INSERT INTO @new (inbox_id, received_at, payload, is_json, store_id, product, rating, review_text, channel, tags)
    SELECT i.inbox_id, i.received_at, i.payload, ISJSON(i.payload),
           f.store_id, JSON_VALUE(j.doc, '$.product'), f.rating, f.review_text, f.channel,
           JSON_QUERY(j.doc, '$.tags')
    FROM dbo.review_inbox AS i
    CROSS APPLY (SELECT CASE WHEN ISJSON(i.payload) = 1 THEN i.payload END AS doc) AS j
    OUTER APPLY OPENJSON(j.doc)
        WITH (store_id int, rating int, review_text nvarchar(2000) '$.text', channel nvarchar(10)) AS f
    WHERE NOT EXISTS (SELECT 1 FROM dbo.product_reviews AS r WHERE r.review_id = i.inbox_id)
      AND NOT EXISTS (SELECT 1 FROM dbo.review_rejects AS x WHERE x.inbox_id = i.inbox_id);

    BEGIN TRANSACTION;

    INSERT INTO dbo.review_rejects (inbox_id, reason, payload)
    SELECT n.inbox_id,
           CASE
               WHEN n.is_json = 0 THEN N'not json'
               WHEN n.rating IS NULL OR n.rating NOT BETWEEN 1 AND 5 THEN N'bad rating'
               ELSE N'unknown product'
           END,
           n.payload
    FROM @new AS n
    WHERE n.is_json = 0
       OR n.rating IS NULL
       OR n.rating NOT BETWEEN 1 AND 5
       OR NOT EXISTS (SELECT 1 FROM dbo.products AS p WHERE p.product_name = n.product);

    DECLARE @rejected int = @@ROWCOUNT;

    INSERT INTO dbo.product_reviews (review_id, product_id, store_id, rating, review_text, channel, tags, received_at)
    SELECT n.inbox_id, p.product_id, n.store_id, n.rating, n.review_text, n.channel, n.tags, n.received_at
    FROM @new AS n
    JOIN dbo.products AS p ON p.product_name = n.product
    WHERE n.is_json = 1 AND n.rating BETWEEN 1 AND 5;

    DECLARE @loaded int = @@ROWCOUNT;

    COMMIT TRANSACTION;

    SELECT @loaded AS rows_loaded, @rejected AS rows_set_aside;
END;
GO

EXEC ai.load_reviews;
GO
