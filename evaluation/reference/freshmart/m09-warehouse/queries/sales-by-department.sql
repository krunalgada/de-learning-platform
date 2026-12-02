-- Sales by department, using the department column on dim.product. The unknown product has no department.
SELECT
    pr.department,
    SUM(f.line_amount) AS sales_amount
FROM fact.sales AS f
INNER JOIN dim.product AS pr ON pr.product_key = f.product_key
GROUP BY pr.department
ORDER BY pr.department;
