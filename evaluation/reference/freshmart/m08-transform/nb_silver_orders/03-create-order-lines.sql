%%sql
CREATE TABLE IF NOT EXISTS silver.order_lines (
  order_id INT,
  line_no INT,
  product_id INT,
  quantity INT,
  unit_price DECIMAL(10,2)
);
