%%sql
-- How many product-days were on promotion
SELECT on_promotion, COUNT(*) AS product_days
FROM gold.product_promo_sales
GROUP BY on_promotion;
