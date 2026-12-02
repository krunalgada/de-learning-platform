-- Runs after every publish. It resets this reference data to the course values every time,
-- so if you change a value on purpose (for example a price, to try the trigger), do it AFTER publishing.
-- MERGE means: update rows that exist, insert rows that do not,
-- so publishing twice never creates duplicates.
-- Loads the FreshMart reference tables (stores, products). The big tables come from the generated insert scripts.

-- stores: 40 rows, identical to stores.csv
MERGE dbo.stores AS t
USING (VALUES
    (1, N'FreshMart Leeds Central', N'Leeds', N'North', N'2016-09-19'),
    (2, N'FreshMart Leeds Market', N'Leeds', N'North', N'2016-10-18'),
    (3, N'FreshMart Manchester Central', N'Manchester', N'North', N'2021-01-26'),
    (4, N'FreshMart Manchester Market', N'Manchester', N'North', N'2019-07-26'),
    (5, N'FreshMart Newcastle Central', N'Newcastle', N'North', N'2023-04-23'),
    (6, N'FreshMart Newcastle Market', N'Newcastle', N'North', N'2019-03-20'),
    (7, N'FreshMart Sheffield Central', N'Sheffield', N'North', N'2024-11-20'),
    (8, N'FreshMart Sheffield Market', N'Sheffield', N'North', N'2012-04-17'),
    (9, N'FreshMart Birmingham Central', N'Birmingham', N'Midlands', N'2023-05-07'),
    (10, N'FreshMart Birmingham Market', N'Birmingham', N'Midlands', N'2016-03-26'),
    (11, N'FreshMart Nottingham Central', N'Nottingham', N'Midlands', N'2012-02-23'),
    (12, N'FreshMart Nottingham Market', N'Nottingham', N'Midlands', N'2023-09-11'),
    (13, N'FreshMart Leicester Central', N'Leicester', N'Midlands', N'2023-04-05'),
    (14, N'FreshMart Leicester Market', N'Leicester', N'Midlands', N'2024-11-18'),
    (15, N'FreshMart Bristol Central', N'Bristol', N'South', N'2020-03-01'),
    (16, N'FreshMart Bristol Market', N'Bristol', N'South', N'2023-04-07'),
    (17, N'FreshMart Southampton Central', N'Southampton', N'South', N'2017-06-29'),
    (18, N'FreshMart Southampton Market', N'Southampton', N'South', N'2024-08-21'),
    (19, N'FreshMart Brighton Central', N'Brighton', N'South', N'2023-09-08'),
    (20, N'FreshMart Brighton Market', N'Brighton', N'South', N'2021-10-20'),
    (21, N'FreshMart Exeter Central', N'Exeter', N'South', N'2024-08-03'),
    (22, N'FreshMart Exeter Market', N'Exeter', N'South', N'2020-01-02'),
    (23, N'FreshMart London Central', N'London', N'London', N'2024-07-04'),
    (24, N'FreshMart London Market', N'London', N'London', N'2017-10-08'),
    (25, N'FreshMart Croydon Central', N'Croydon', N'London', N'2012-10-26'),
    (26, N'FreshMart Croydon Market', N'Croydon', N'London', N'2017-01-10'),
    (27, N'FreshMart Ealing Central', N'Ealing', N'London', N'2024-11-05'),
    (28, N'FreshMart Ealing Market', N'Ealing', N'London', N'2021-10-01'),
    (29, N'FreshMart Edinburgh Central', N'Edinburgh', N'Scotland', N'2021-01-15'),
    (30, N'FreshMart Edinburgh Market', N'Edinburgh', N'Scotland', N'2022-04-05'),
    (31, N'FreshMart Glasgow Central', N'Glasgow', N'Scotland', N'2014-10-01'),
    (32, N'FreshMart Glasgow Market', N'Glasgow', N'Scotland', N'2022-06-15'),
    (33, N'FreshMart Aberdeen Central', N'Aberdeen', N'Scotland', N'2016-08-05'),
    (34, N'FreshMart Aberdeen Market', N'Aberdeen', N'Scotland', N'2016-02-16'),
    (35, N'FreshMart Cardiff Central', N'Cardiff', N'Wales', N'2017-02-09'),
    (36, N'FreshMart Cardiff Market', N'Cardiff', N'Wales', N'2024-12-28'),
    (37, N'FreshMart Swansea Central', N'Swansea', N'Wales', N'2012-02-17'),
    (38, N'FreshMart Swansea Market', N'Swansea', N'Wales', N'2012-02-24'),
    (39, N'FreshMart Newport Central', N'Newport', N'Wales', N'2016-10-11'),
    (40, N'FreshMart Newport Market', N'Newport', N'Wales', N'2020-11-14')
) AS s (store_id, store_name, city, region, opened_on)
    ON t.store_id = s.store_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.store_name, s.city, s.region, s.opened_on EXCEPT SELECT t.store_name, t.city, t.region, t.opened_on) THEN
    UPDATE SET
        t.store_name = s.store_name,
        t.city = s.city,
        t.region = s.region,
        t.opened_on = s.opened_on
WHEN NOT MATCHED BY TARGET THEN
    INSERT (store_id, store_name, city, region, opened_on)
    VALUES (s.store_id, s.store_name, s.city, s.region, s.opened_on);
GO

-- products: 120 rows, identical to products.csv
MERGE dbo.products AS t
USING (VALUES
    (1, N'Apples Small', N'Fruit', 2.60, 1),
    (2, N'Apples Large', N'Fruit', 5.57, 1),
    (3, N'Bananas Small', N'Fruit', 2.77, 1),
    (4, N'Bananas Large', N'Fruit', 3.61, 1),
    (5, N'Grapes Small', N'Fruit', 1.10, 1),
    (6, N'Grapes Large', N'Fruit', 4.22, 0),
    (7, N'Oranges Small', N'Fruit', 3.82, 1),
    (8, N'Oranges Large', N'Fruit', 5.00, 1),
    (9, N'Pears Small', N'Fruit', 3.12, 1),
    (10, N'Pears Large', N'Fruit', 3.58, 1),
    (11, N'Strawberries Small', N'Fruit', 2.52, 1),
    (12, N'Strawberries Large', N'Fruit', 1.96, 1),
    (13, N'Blueberries Small', N'Fruit', 3.52, 1),
    (14, N'Blueberries Large', N'Fruit', 2.65, 1),
    (15, N'Mango Small', N'Fruit', 4.49, 0),
    (16, N'Mango Large', N'Fruit', 1.69, 1),
    (17, N'Pineapple Small', N'Fruit', 0.91, 0),
    (18, N'Pineapple Large', N'Fruit', 7.03, 1),
    (19, N'Plums Small', N'Fruit', 3.39, 1),
    (20, N'Plums Large', N'Fruit', 3.44, 1),
    (21, N'Carrots Small', N'Vegetables', 0.75, 1),
    (22, N'Carrots Large', N'Vegetables', 2.22, 1),
    (23, N'Potatoes Small', N'Vegetables', 2.44, 1),
    (24, N'Potatoes Large', N'Vegetables', 1.00, 1),
    (25, N'Onions Small', N'Vegetables', 0.62, 1),
    (26, N'Onions Large', N'Vegetables', 5.02, 1),
    (27, N'Broccoli Small', N'Vegetables', 1.95, 1),
    (28, N'Broccoli Large', N'Vegetables', 3.05, 1),
    (29, N'Spinach Small', N'Vegetables', 2.12, 1),
    (30, N'Spinach Large', N'Vegetables', 1.40, 1),
    (31, N'Peppers Small', N'Vegetables', 2.30, 1),
    (32, N'Peppers Large', N'Vegetables', 2.92, 1),
    (33, N'Tomatoes Small', N'Vegetables', 2.41, 1),
    (34, N'Tomatoes Large', N'Vegetables', 3.71, 1),
    (35, N'Cucumber Small', N'Vegetables', 0.72, 1),
    (36, N'Cucumber Large', N'Vegetables', 2.07, 0),
    (37, N'Leeks Small', N'Vegetables', 3.12, 1),
    (38, N'Leeks Large', N'Vegetables', 3.85, 1),
    (39, N'Mushrooms Small', N'Vegetables', 2.34, 1),
    (40, N'Mushrooms Large', N'Vegetables', 1.15, 1),
    (41, N'Milk Small', N'Dairy', 3.16, 1),
    (42, N'Milk Large', N'Dairy', 6.73, 1),
    (43, N'Butter Small', N'Dairy', 4.08, 1),
    (44, N'Butter Large', N'Dairy', 8.05, 1),
    (45, N'Cheddar Small', N'Dairy', 2.97, 1),
    (46, N'Cheddar Large', N'Dairy', 5.07, 1),
    (47, N'Yoghurt Small', N'Dairy', 2.43, 1),
    (48, N'Yoghurt Large', N'Dairy', 1.49, 1),
    (49, N'Cream Small', N'Dairy', 4.86, 1),
    (50, N'Cream Large', N'Dairy', 3.64, 0),
    (51, N'Eggs Small', N'Dairy', 1.60, 1),
    (52, N'Eggs Large', N'Dairy', 4.72, 1),
    (53, N'Mozzarella Small', N'Dairy', 1.38, 1),
    (54, N'Mozzarella Large', N'Dairy', 6.60, 1),
    (55, N'Feta Small', N'Dairy', 4.22, 1),
    (56, N'Feta Large', N'Dairy', 4.47, 1),
    (57, N'Cottage Cheese Small', N'Dairy', 1.68, 1),
    (58, N'Cottage Cheese Large', N'Dairy', 7.20, 1),
    (59, N'Kefir Small', N'Dairy', 2.71, 1),
    (60, N'Kefir Large', N'Dairy', 6.23, 1),
    (61, N'White Loaf Small', N'Bakery', 1.75, 1),
    (62, N'White Loaf Large', N'Bakery', 3.45, 1),
    (63, N'Brown Loaf Small', N'Bakery', 1.64, 1),
    (64, N'Brown Loaf Large', N'Bakery', 3.05, 1),
    (65, N'Bagels Small', N'Bakery', 2.92, 0),
    (66, N'Bagels Large', N'Bakery', 5.35, 1),
    (67, N'Croissants Small', N'Bakery', 1.23, 1),
    (68, N'Croissants Large', N'Bakery', 1.25, 1),
    (69, N'Baguette Small', N'Bakery', 2.08, 1),
    (70, N'Baguette Large', N'Bakery', 3.90, 1),
    (71, N'Muffins Small', N'Bakery', 3.90, 1),
    (72, N'Muffins Large', N'Bakery', 2.65, 1),
    (73, N'Rolls Small', N'Bakery', 1.45, 1),
    (74, N'Rolls Large', N'Bakery', 3.57, 1),
    (75, N'Sourdough Small', N'Bakery', 2.88, 1),
    (76, N'Sourdough Large', N'Bakery', 2.50, 1),
    (77, N'Flatbread Small', N'Bakery', 0.82, 1),
    (78, N'Flatbread Large', N'Bakery', 3.38, 1),
    (79, N'Scones Small', N'Bakery', 1.72, 1),
    (80, N'Scones Large', N'Bakery', 5.07, 1),
    (81, N'Orange Juice Small', N'Drinks', 1.07, 1),
    (82, N'Orange Juice Large', N'Drinks', 7.98, 1),
    (83, N'Sparkling Water Small', N'Drinks', 0.72, 1),
    (84, N'Sparkling Water Large', N'Drinks', 4.90, 1),
    (85, N'Cola Small', N'Drinks', 0.77, 1),
    (86, N'Cola Large', N'Drinks', 6.63, 1),
    (87, N'Green Tea Small', N'Drinks', 1.79, 1),
    (88, N'Green Tea Large', N'Drinks', 4.10, 1),
    (89, N'Coffee Beans Small', N'Drinks', 2.23, 1),
    (90, N'Coffee Beans Large', N'Drinks', 7.55, 1),
    (91, N'Apple Juice Small', N'Drinks', 2.85, 1),
    (92, N'Apple Juice Large', N'Drinks', 1.98, 1),
    (93, N'Lemonade Small', N'Drinks', 4.65, 1),
    (94, N'Lemonade Large', N'Drinks', 2.77, 1),
    (95, N'Oat Drink Small', N'Drinks', 2.60, 1),
    (96, N'Oat Drink Large', N'Drinks', 4.40, 1),
    (97, N'Ginger Beer Small', N'Drinks', 5.41, 1),
    (98, N'Ginger Beer Large', N'Drinks', 8.07, 0),
    (99, N'Cold Brew Small', N'Drinks', 1.54, 1),
    (100, N'Cold Brew Large', N'Drinks', 3.60, 1),
    (101, N'Dish Soap Small', N'Household', 3.84, 1),
    (102, N'Dish Soap Large', N'Household', 6.58, 1),
    (103, N'Bin Bags Small', N'Household', 2.57, 1),
    (104, N'Bin Bags Large', N'Household', 10.58, 1),
    (105, N'Kitchen Roll Small', N'Household', 2.51, 1),
    (106, N'Kitchen Roll Large', N'Household', 7.44, 1),
    (107, N'Laundry Liquid Small', N'Household', 5.90, 1),
    (108, N'Laundry Liquid Large', N'Household', 9.94, 0),
    (109, N'Sponges Small', N'Household', 3.22, 1),
    (110, N'Sponges Large', N'Household', 1.93, 1),
    (111, N'Foil Small', N'Household', 3.07, 1),
    (112, N'Foil Large', N'Household', 6.01, 1),
    (113, N'Bleach Small', N'Household', 8.06, 0),
    (114, N'Bleach Large', N'Household', 5.24, 1),
    (115, N'Light Bulbs Small', N'Household', 6.55, 1),
    (116, N'Light Bulbs Large', N'Household', 9.81, 1),
    (117, N'Batteries Small', N'Household', 1.49, 0),
    (118, N'Batteries Large', N'Household', 2.25, 1),
    (119, N'Floor Cleaner Small', N'Household', 4.24, 1),
    (120, N'Floor Cleaner Large', N'Household', 11.36, 1)
) AS s (product_id, product_name, category, unit_price, is_active)
    ON t.product_id = s.product_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.product_name, s.category, s.unit_price, s.is_active EXCEPT SELECT t.product_name, t.category, t.unit_price, t.is_active) THEN
    UPDATE SET
        t.product_name = s.product_name,
        t.category = s.category,
        t.unit_price = s.unit_price,
        t.is_active = s.is_active
WHEN NOT MATCHED BY TARGET THEN
    INSERT (product_id, product_name, category, unit_price, is_active)
    VALUES (s.product_id, s.product_name, s.category, s.unit_price, s.is_active);
GO

-- Plan 10 (M09): merchandising reference data, loaded the same way as the tables above.

-- product_categories: 12 rows, identical to product_categories.csv
MERGE dbo.product_categories AS t
USING (VALUES
    (1, N'All products', NULL),
    (2, N'Fresh food', 1),
    (3, N'Cupboard', 1),
    (4, N'Home', 1),
    (5, N'Produce', 2),
    (6, N'Chilled', 2),
    (7, N'Fruit', 5),
    (8, N'Vegetables', 5),
    (9, N'Dairy', 6),
    (10, N'Bakery', 2),
    (11, N'Drinks', 3),
    (12, N'Household', 4)
) AS s (category_id, category_name, parent_category_id)
    ON t.category_id = s.category_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.category_name, s.parent_category_id EXCEPT SELECT t.category_name, t.parent_category_id) THEN
    UPDATE SET
        t.category_name = s.category_name,
        t.parent_category_id = s.parent_category_id
WHEN NOT MATCHED BY TARGET THEN
    INSERT (category_id, category_name, parent_category_id)
    VALUES (s.category_id, s.category_name, s.parent_category_id);
GO

-- product_ranges: 5 rows, identical to product_ranges.csv
MERGE dbo.product_ranges AS t
USING (VALUES
    (1, N'Breakfast'),
    (2, N'Lunchbox'),
    (3, N'Healthy choice'),
    (4, N'Baking'),
    (5, N'Cleaning')
) AS s (range_id, range_name)
    ON t.range_id = s.range_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.range_name EXCEPT SELECT t.range_name) THEN
    UPDATE SET
        t.range_name = s.range_name
WHEN NOT MATCHED BY TARGET THEN
    INSERT (range_id, range_name)
    VALUES (s.range_id, s.range_name);
GO

-- product_range_members: 34 rows, identical to product_range_members.csv
MERGE dbo.product_range_members AS t
USING (VALUES
    (1, 3),
    (1, 41),
    (1, 47),
    (1, 51),
    (1, 65),
    (1, 67),
    (1, 81),
    (2, 1),
    (2, 3),
    (2, 35),
    (2, 45),
    (2, 73),
    (2, 81),
    (2, 91),
    (3, 1),
    (3, 13),
    (3, 21),
    (3, 27),
    (3, 29),
    (3, 47),
    (3, 95),
    (4, 41),
    (4, 43),
    (4, 49),
    (4, 51),
    (4, 71),
    (4, 111),
    (5, 101),
    (5, 103),
    (5, 105),
    (5, 107),
    (5, 109),
    (5, 113),
    (5, 119)
) AS s (range_id, product_id)
    ON t.range_id = s.range_id AND t.product_id = s.product_id
WHEN NOT MATCHED BY TARGET THEN
    INSERT (range_id, product_id)
    VALUES (s.range_id, s.product_id);
GO
