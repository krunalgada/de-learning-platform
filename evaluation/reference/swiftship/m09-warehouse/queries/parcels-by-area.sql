-- Parcels by area, using the area column on dim.depot. The unknown depot has no area.
SELECT
    dp.area,
    COUNT(*) AS parcels
FROM fact.parcels AS f
INNER JOIN dim.depot AS dp ON dp.depot_key = f.depot_key
GROUP BY dp.area
ORDER BY dp.area;
