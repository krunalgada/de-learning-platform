-- 05-tuning-recommendations.sql: what the database's own advisor suggests (it may be empty on a quiet database).
-- Read only. Automatic index creation stays off in this course: an index it adds would be a change M14 never saw.
SELECT
    name,
    type,
    reason,
    score,
    JSON_VALUE(state, '$.currentValue') AS state_now,
    valid_since,
    last_refresh
FROM sys.dm_db_tuning_recommendations
ORDER BY score DESC;
