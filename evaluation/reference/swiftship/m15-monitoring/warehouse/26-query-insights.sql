-- 26-query-insights.sql: what the warehouse remembers about finished queries. Read only.
-- A finished query can take up to 15 minutes to show up here. Run each SELECT on its own.

-- 1. Your two labelled queries
SELECT TOP (10) label, start_time, total_elapsed_time_ms, row_count, status
FROM queryinsights.exec_requests_history
WHERE label LIKE 'm15-%'
ORDER BY start_time DESC;

-- 2. The queries with the longest typical run time
SELECT TOP (10) *
FROM queryinsights.long_running_queries;

-- 3. The queries that run most often
SELECT TOP (10) *
FROM queryinsights.frequently_run_queries;
