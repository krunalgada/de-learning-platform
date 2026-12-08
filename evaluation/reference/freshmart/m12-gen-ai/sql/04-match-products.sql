-- M12-L04: rescue reviews with a misspelled product name. Safe to run twice.
CREATE OR ALTER PROCEDURE ai.match_review_products
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @match TABLE (inbox_id int NOT NULL PRIMARY KEY, product_id int NOT NULL);

    -- Keep a match only when one product is nearest, and at most 2 edits away.
    INSERT INTO @match (inbox_id, product_id)
    SELECT c.inbox_id, c.product_id
    FROM
    (
        SELECT x.inbox_id, p.product_id, d.edits,
               RANK() OVER (PARTITION BY x.inbox_id ORDER BY d.edits) AS place,
               COUNT(*) OVER (PARTITION BY x.inbox_id, d.edits) AS ties
        FROM dbo.review_rejects AS x
        CROSS JOIN dbo.products AS p
        CROSS APPLY
        (
            SELECT EDIT_DISTANCE(
                       JSON_VALUE(x.payload, '$.product') COLLATE Latin1_General_100_CI_AS,
                       p.product_name COLLATE Latin1_General_100_CI_AS) AS edits
        ) AS d
        WHERE x.reason = N'unknown product' AND x.resolved_at IS NULL
    ) AS c
    WHERE c.place = 1 AND c.ties = 1 AND c.edits <= 2;

    BEGIN TRANSACTION;

    INSERT INTO dbo.product_reviews (review_id, product_id, store_id, rating, review_text, channel, tags, received_at, clean_text)
    SELECT x.inbox_id, m.product_id, f.store_id, f.rating, f.review_text, f.channel,
           JSON_QUERY(x.payload, '$.tags'), i.received_at, ai.redact_text(f.review_text)
    FROM @match AS m
    JOIN dbo.review_rejects AS x ON x.inbox_id = m.inbox_id
    JOIN dbo.review_inbox AS i ON i.inbox_id = m.inbox_id
    CROSS APPLY OPENJSON(x.payload)
        WITH (store_id int, rating int, review_text nvarchar(2000) '$.text', channel nvarchar(10)) AS f
    WHERE NOT EXISTS (SELECT 1 FROM dbo.product_reviews AS r WHERE r.review_id = m.inbox_id);

    DECLARE @matched int = @@ROWCOUNT;

    UPDATE x
    SET resolved_at = SYSUTCDATETIME()
    FROM dbo.review_rejects AS x
    JOIN @match AS m ON m.inbox_id = x.inbox_id;

    COMMIT TRANSACTION;

    SELECT @matched AS rows_matched,
           COUNT(*) AS rows_still_unknown
    FROM dbo.review_rejects
    WHERE reason = N'unknown product' AND resolved_at IS NULL;
END;
GO

EXEC ai.match_review_products;
GO

-- Two ways to score how alike two names are: fewer edits is closer, a higher similarity is closer.
SELECT TOP (5) p.product_name,
       EDIT_DISTANCE(N'Green Tae Small' COLLATE Latin1_General_100_CI_AS,
                     p.product_name COLLATE Latin1_General_100_CI_AS) AS edits,
       JARO_WINKLER_SIMILARITY(N'Green Tae Small' COLLATE Latin1_General_100_CI_AS,
                               p.product_name COLLATE Latin1_General_100_CI_AS) AS similarity
FROM dbo.products AS p
ORDER BY edits, similarity DESC;

SELECT COUNT(*) AS reviews_now,
       SUM(CASE WHEN REGEXP_LIKE(review_text, N'@example\.com') THEN 1 ELSE 0 END) AS with_email,
       SUM(CASE WHEN REGEXP_LIKE(review_text, N'07700 900\d{3}') THEN 1 ELSE 0 END) AS with_phone,
       SUM(CASE WHEN REGEXP_LIKE(review_text, N'FM-\d{6}') THEN 1 ELSE 0 END) AS with_order_reference
FROM dbo.product_reviews;
GO
