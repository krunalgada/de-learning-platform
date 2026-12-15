%%sql
-- The table the stream writes to: every micro-batch adds files, so numFiles grows
DESCRIBE DETAIL bronze.till_events;
