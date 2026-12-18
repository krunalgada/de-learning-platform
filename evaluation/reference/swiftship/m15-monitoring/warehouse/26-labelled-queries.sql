-- 26-labelled-queries.sql: two report queries, each with a label so you can find them later in query insights.
-- Run each one on its own.
SELECT depot_name, SUM(weight_kg) AS total_weight_kg
FROM rpt.v_parcels
GROUP BY depot_name
OPTION (LABEL = 'm15-weight-by-depot');

SELECT account_type, SUM(weight_kg) AS total_weight_kg
FROM rpt.v_parcels
GROUP BY account_type
OPTION (LABEL = 'm15-weight-by-account');
