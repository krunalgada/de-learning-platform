-- 27-rewrite.sql: the same answer (parcel weight for depot 9) written two ways.
-- The labels let you compare the two runs in query insights. Run each query on its own.

-- Wider: goes through the whole report view, which joins five tables, then filters
SELECT v.depot_name, SUM(v.weight_kg) AS total_weight_kg
FROM rpt.v_parcels AS v
WHERE v.depot_id = 9
GROUP BY v.depot_name
OPTION (LABEL = 'm15-27-wide');

-- Narrower: keeps only depot 9 first, then joins just the fact table to it
SELECT dp.depot_name, SUM(f.weight_kg) AS total_weight_kg
FROM (SELECT depot_key, depot_name FROM dim.depot WHERE depot_id = 9) AS dp
INNER JOIN fact.parcels AS f ON f.depot_key = dp.depot_key
GROUP BY dp.depot_name
OPTION (LABEL = 'm15-27-narrow');
