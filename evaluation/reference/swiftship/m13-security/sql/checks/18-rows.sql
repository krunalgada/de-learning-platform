-- M13-L18 checks. Read only. Run as the test user. Counts change as you load more data,
-- so the lesson checks two facts, not a total: nothing outside England, and something in England.
-- depot_reader may not read dbo.network_areas, so the depot's city tells the two apart.
SELECT
    COUNT(CASE WHEN a.area <> N'England' THEN 1 END) AS shipments_outside_england,
    COUNT(CASE WHEN a.area = N'England' THEN 1 END) AS shipments_in_england
FROM dbo.shipments AS s
INNER JOIN dbo.routes AS r ON r.route_id = s.route_id
INNER JOIN dbo.depots AS d ON d.depot_id = r.from_depot_id
CROSS APPLY (SELECT CASE WHEN d.city IN (N'Glasgow', N'Edinburgh', N'Cardiff')
                         THEN N'Elsewhere' ELSE N'England' END AS area) AS a;
