-- M12-L05 checks. Read only.
SELECT OBJECTPROPERTYEX(OBJECT_ID(N'dbo.product_reviews'), 'TableFulltextPopulateStatus') AS populate_status,
       OBJECTPROPERTYEX(OBJECT_ID(N'dbo.product_reviews'), 'TableFulltextItemCount') AS rows_indexed;

-- CONTAINS looks for the exact word.
SELECT COUNT(*) AS reviews_with_the_word
FROM dbo.product_reviews
WHERE CONTAINS(clean_text, N'bruised');

-- FREETEXT also matches other forms of the words.
SELECT TOP (5) review_id, clean_text
FROM dbo.product_reviews
WHERE FREETEXT(clean_text, N'bruised bananas')
ORDER BY review_id;

-- CONTAINSTABLE gives each match a rank: higher is a better match.
SELECT TOP (5) r.review_id, k.[RANK] AS match_rank, r.clean_text
FROM CONTAINSTABLE(dbo.product_reviews, clean_text, N'bruised OR squashed') AS k
JOIN dbo.product_reviews AS r ON r.review_id = k.[KEY]
ORDER BY k.[RANK] DESC, r.review_id;
