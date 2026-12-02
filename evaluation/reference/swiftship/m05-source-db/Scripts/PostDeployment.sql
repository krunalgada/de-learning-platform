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

-- Plan 10 (M09): merchandising reference data, loaded the same way as the tables above.

-- network_areas: 19 rows, identical to network_areas.csv
MERGE dbo.network_areas AS t
USING (VALUES
    (1, N'UK network', NULL),
    (2, N'England', 1),
    (3, N'Scotland', 1),
    (4, N'Wales', 1),
    (5, N'North England', 2),
    (6, N'Midlands', 2),
    (7, N'South England', 2),
    (8, N'Leeds', 5),
    (9, N'Manchester', 5),
    (10, N'Newcastle', 5),
    (11, N'Sheffield', 5),
    (12, N'Birmingham', 6),
    (13, N'Nottingham', 6),
    (14, N'Bristol', 7),
    (15, N'London', 7),
    (16, N'Southampton', 7),
    (17, N'Glasgow', 3),
    (18, N'Edinburgh', 3),
    (19, N'Cardiff', 4)
) AS s (area_id, area_name, parent_area_id)
    ON t.area_id = s.area_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.area_name, s.parent_area_id EXCEPT SELECT t.area_name, t.parent_area_id) THEN
    UPDATE SET
        t.area_name = s.area_name,
        t.parent_area_id = s.parent_area_id
WHEN NOT MATCHED BY TARGET THEN
    INSERT (area_id, area_name, parent_area_id)
    VALUES (s.area_id, s.area_name, s.parent_area_id);
GO

-- route_groups: 4 rows, identical to route_groups.csv
MERGE dbo.route_groups AS t
USING (VALUES
    (1, N'Night trunk'),
    (2, N'Scotland link'),
    (3, N'Coastal'),
    (4, N'Express corridor')
) AS s (group_id, group_name)
    ON t.group_id = s.group_id
-- Only touch a row when some value really differs (EXCEPT treats NULL = NULL as equal).
WHEN MATCHED AND EXISTS (SELECT s.group_name EXCEPT SELECT t.group_name) THEN
    UPDATE SET
        t.group_name = s.group_name
WHEN NOT MATCHED BY TARGET THEN
    INSERT (group_id, group_name)
    VALUES (s.group_id, s.group_name);
GO

-- route_group_members: 36 rows, identical to route_group_members.csv
MERGE dbo.route_group_members AS t
USING (VALUES
    (1, 2),
    (1, 6),
    (1, 11),
    (1, 14),
    (1, 16),
    (1, 19),
    (1, 22),
    (1, 24),
    (1, 25),
    (1, 26),
    (1, 29),
    (1, 30),
    (2, 2),
    (2, 6),
    (2, 7),
    (2, 8),
    (2, 10),
    (2, 18),
    (2, 24),
    (2, 26),
    (2, 30),
    (3, 5),
    (3, 12),
    (3, 15),
    (3, 17),
    (3, 20),
    (3, 21),
    (3, 23),
    (3, 25),
    (3, 29),
    (4, 5),
    (4, 7),
    (4, 9),
    (4, 18),
    (4, 20),
    (4, 21)
) AS s (group_id, route_id)
    ON t.group_id = s.group_id AND t.route_id = s.route_id
WHEN NOT MATCHED BY TARGET THEN
    INSERT (group_id, route_id)
    VALUES (s.group_id, s.route_id);
GO
