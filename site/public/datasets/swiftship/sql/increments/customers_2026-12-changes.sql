-- December changes (made by generate_data.py). Safe to run twice: every statement sets a fixed value.

UPDATE dbo.customers SET account_type = N'business' WHERE customer_id = 216;
UPDATE dbo.customers SET account_type = N'business' WHERE customer_id = 15;
UPDATE dbo.customers SET account_type = N'business' WHERE customer_id = 312;
UPDATE dbo.customers SET account_type = N'business' WHERE customer_id = 251;
UPDATE dbo.customers SET account_type = N'business' WHERE customer_id = 261;
UPDATE dbo.customers SET account_type = N'business' WHERE customer_id = 170;

UPDATE dbo.customers SET city = N'Leeds' WHERE customer_id = 154;
UPDATE dbo.customers SET city = N'Birmingham' WHERE customer_id = 289;

UPDATE dbo.customers SET first_name = N'Sophia' WHERE customer_id = 216;

UPDATE dbo.depots SET depot_name = N'SwiftShip Sheffield Hub' WHERE depot_id = 12;
