-- M13-L18 checks. Read only. Run as the test user. Counts change as you load more data,
-- so the lesson checks two facts, not a total: nothing outside England, and something in England.
SELECT
    COUNT(CASE WHEN NOT (p.area_name = N'England' OR g.area_name = N'England') THEN 1 END) AS shipments_outside_england,
    COUNT(CASE WHEN p.area_name = N'England' OR g.area_name = N'England' THEN 1 END) AS shipments_in_england
FROM dbo.shipments AS s
INNER JOIN dbo.routes AS r ON r.route_id = s.route_id
INNER JOIN dbo.depots AS d ON d.depot_id = r.from_depot_id
INNER JOIN dbo.network_areas AS c ON c.area_name = d.city
INNER JOIN dbo.network_areas AS p ON p.area_id = c.parent_area_id
LEFT JOIN dbo.network_areas AS g ON g.area_id = p.parent_area_id;
