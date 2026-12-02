-- The versions of one customer (customer 216): after the December change you should see two rows.
SELECT customer_id, first_name, city, account_type, valid_from, valid_to, is_current
FROM dim.customer
WHERE customer_id = 216
ORDER BY valid_from;
