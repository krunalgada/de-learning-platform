%%sql
-- VACUUM deletes files no version of the table needs any more. The default keeps 7 days (168 hours) of history.
VACUUM silver.shipments;
