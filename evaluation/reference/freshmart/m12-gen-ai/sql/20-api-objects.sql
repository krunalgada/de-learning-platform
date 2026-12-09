-- M12-L20: a view for the API. Safe to run twice.
CREATE OR ALTER VIEW dbo.v_product_rating
AS
SELECT p.product_id,
       p.product_name,
       COUNT(*) AS reviews,
       CAST(AVG(r.rating * 1.0) AS decimal(3, 2)) AS avg_rating
FROM dbo.products AS p
JOIN dbo.product_reviews AS r ON r.product_id = p.product_id
GROUP BY p.product_id, p.product_name;
GO
