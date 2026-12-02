-- The versions of one customer (customer 476): after the December change you should see two rows.
SELECT customer_id, first_name, city, loyalty_tier, valid_from, valid_to, is_current
FROM dim.customer
WHERE customer_id = 476
ORDER BY valid_from;
