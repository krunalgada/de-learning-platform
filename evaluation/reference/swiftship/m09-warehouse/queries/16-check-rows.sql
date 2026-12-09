-- M13-L08 checks. Read only. Run each one as the account named above it.
-- Work user: all the rows (the number matches the silver table).
-- Test user (private window): only the depots of the test area.
SELECT COUNT(*) AS fact_rows_i_can_see
FROM fact.parcels;

SELECT dp.area, COUNT(*) AS fact_rows
FROM fact.parcels AS f
INNER JOIN dim.depot AS dp ON dp.depot_key = f.depot_key
GROUP BY dp.area
ORDER BY dp.area;
