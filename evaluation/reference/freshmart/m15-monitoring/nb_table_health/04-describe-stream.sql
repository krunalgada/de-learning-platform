%%sql
-- The table the eventstream writes to: every small batch adds files, so numFiles grows
DESCRIBE DETAIL bronze.till_events;
