-- M12-L02 checks. Read only.
SELECT COUNT(*) AS rows_loaded
FROM dbo.product_reviews;

SELECT reason, COUNT(*) AS rows_set_aside
FROM dbo.review_rejects
GROUP BY reason
ORDER BY reason;

-- The reviews of one product, back out as JSON.
SELECT p.product_name,
       JSON_ARRAYAGG(
           JSON_OBJECT('review_id': r.review_id, 'rating': r.rating, 'text': r.review_text)
           ORDER BY r.review_id
       ) AS reviews
FROM dbo.product_reviews AS r
JOIN dbo.products AS p ON p.product_id = r.product_id
WHERE p.product_id = 87
GROUP BY p.product_name;
