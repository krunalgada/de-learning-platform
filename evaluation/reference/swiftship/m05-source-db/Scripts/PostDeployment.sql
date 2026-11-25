-- Runs after every publish. It resets this reference data to the course values every time,
-- so if you change a value on purpose (for example a price, to try the trigger), do it AFTER publishing.
-- MERGE means: update rows that exist, insert rows that do not,
-- so publishing twice never creates duplicates.
-- Loads the SwiftShip reference tables (depots, routes). The big tables come from the generated insert scripts.

-- depots: 12 rows, identical to depots.csv
MERGE dbo.depots AS t
USING (VALUES
    (1, N'SwiftShip Leeds Depot', N'Leeds', N'2013-04-08'),
    (2, N'SwiftShip Bristol Depot', N'Bristol', N'2010-07-19'),
    (3, N'SwiftShip Birmingham Depot', N'Birmingham', N'2015-04-04'),
    (4, N'SwiftShip Manchester Depot', N'Manchester', N'2014-07-16'),
    (5, N'SwiftShip London Depot', N'London', N'2014-10-28'),
    (6, N'SwiftShip Glasgow Depot', N'Glasgow', N'2017-09-14'),
    (7, N'SwiftShip Cardiff Depot', N'Cardiff', N'2016-09-29'),
    (8, N'SwiftShip Newcastle Depot', N'Newcastle', N'2014-11-09'),
    (9, N'SwiftShip Nottingham Depot', N'Nottingham', N'2017-09-24'),
    (10, N'SwiftShip Southampton Depot', N'Southampton', N'2020-06-06'),
    (11, N'SwiftShip Edinburgh Depot', N'Edinburgh', N'2011-05-13'),
    (12, N'SwiftShip Sheffield Depot', N'Sheffield', N'2010-03-30')
) AS s (depot_id, depot_name, city, opened_on)
    ON t.depot_id = s.depot_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.depot_name, s.city, s.opened_on EXCEPT SELECT t.depot_name, t.city, t.opened_on) THEN
    UPDATE SET
        t.depot_name = s.depot_name,
        t.city = s.city,
        t.opened_on = s.opened_on
WHEN NOT MATCHED BY TARGET THEN
    INSERT (depot_id, depot_name, city, opened_on)
    VALUES (s.depot_id, s.depot_name, s.city, s.opened_on);
GO

-- routes: 30 rows, identical to routes.csv
MERGE dbo.routes AS t
USING (VALUES
    (1, 9, 3, 238),
    (2, 7, 11, 587),
    (3, 7, 8, 139),
    (4, 12, 3, 169),
    (5, 3, 10, 112),
    (6, 11, 8, 669),
    (7, 6, 12, 119),
    (8, 9, 6, 129),
    (9, 5, 9, 161),
    (10, 6, 7, 175),
    (11, 3, 1, 559),
    (12, 2, 7, 219),
    (13, 4, 7, 163),
    (14, 8, 9, 616),
    (15, 8, 10, 342),
    (16, 7, 3, 606),
    (17, 7, 10, 209),
    (18, 11, 5, 349),
    (19, 7, 4, 376),
    (20, 2, 8, 117),
    (21, 8, 2, 114),
    (22, 12, 7, 621),
    (23, 10, 8, 210),
    (24, 7, 6, 398),
    (25, 2, 12, 689),
    (26, 11, 6, 394),
    (27, 8, 3, 185),
    (28, 9, 1, 298),
    (29, 9, 2, 538),
    (30, 11, 9, 432)
) AS s (route_id, from_depot_id, to_depot_id, distance_km)
    ON t.route_id = s.route_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.from_depot_id, s.to_depot_id, s.distance_km EXCEPT SELECT t.from_depot_id, t.to_depot_id, t.distance_km) THEN
    UPDATE SET
        t.from_depot_id = s.from_depot_id,
        t.to_depot_id = s.to_depot_id,
        t.distance_km = s.distance_km
WHEN NOT MATCHED BY TARGET THEN
    INSERT (route_id, from_depot_id, to_depot_id, distance_km)
    VALUES (s.route_id, s.from_depot_id, s.to_depot_id, s.distance_km);
GO
