-- seq_order_no: hands out the next customer-facing order number (1, 2, 3, ...).
-- orders.order_no uses it as its DEFAULT, so every new order gets a number automatically.
CREATE SEQUENCE dbo.seq_order_no
    AS int
    START WITH 1
    INCREMENT BY 1
    NO CYCLE;
