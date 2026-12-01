%%sql
-- Walk-in lines are kept, with no customer name
SELECT customer_type, COUNT(*) AS lines, COUNT(first_name) AS lines_with_a_name
FROM silver.sales_lines
GROUP BY customer_type;
