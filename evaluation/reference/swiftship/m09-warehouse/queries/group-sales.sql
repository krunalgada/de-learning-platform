-- Parcels by route group, through the bridge. A route in two groups is counted once in each group.
SELECT
    g.group_name,
    COUNT(*) AS parcels
FROM fact.parcels AS f
INNER JOIN dim.route_group_bridge AS b ON b.route_key = f.route_key
INNER JOIN dim.route_group AS g ON g.group_key = b.group_key
GROUP BY g.group_name
ORDER BY g.group_name;

-- The double count: adding the group totals gives more than the real parcels on those routes.
WITH by_group AS
(
    SELECT
        g.group_name,
        COUNT(*) AS parcels
    FROM fact.parcels AS f
    INNER JOIN dim.route_group_bridge AS b ON b.route_key = f.route_key
    INNER JOIN dim.route_group AS g ON g.group_key = b.group_key
    GROUP BY g.group_name
)
SELECT
    SUM(parcels) AS sum_of_group_parcels,
    (
        SELECT COUNT(*)
        FROM fact.parcels AS f
        WHERE EXISTS (SELECT 1 FROM dim.route_group_bridge AS b WHERE b.route_key = f.route_key)
    ) AS parcels_in_any_group
FROM by_group;
