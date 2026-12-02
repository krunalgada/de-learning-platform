-- December changes (made by generate_data.py). Safe to run twice: every statement sets a fixed value.

UPDATE dbo.customers SET loyalty_tier = N'None' WHERE customer_id = 476;
UPDATE dbo.customers SET loyalty_tier = N'Gold' WHERE customer_id = 265;
UPDATE dbo.customers SET loyalty_tier = N'Gold' WHERE customer_id = 366;
UPDATE dbo.customers SET loyalty_tier = N'Gold' WHERE customer_id = 395;
UPDATE dbo.customers SET loyalty_tier = N'None' WHERE customer_id = 313;
UPDATE dbo.customers SET loyalty_tier = N'Gold' WHERE customer_id = 111;

UPDATE dbo.customers SET city = N'Manchester' WHERE customer_id = 486;
UPDATE dbo.customers SET city = N'Leicester' WHERE customer_id = 433;

UPDATE dbo.customers SET first_name = N'Yousuf' WHERE customer_id = 476;

UPDATE dbo.stores SET store_name = N'FreshMart Glasgow Central Plus' WHERE store_id = 31;
