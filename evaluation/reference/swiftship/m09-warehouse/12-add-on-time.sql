-- Run once. Add the column the on-time rate needs. NULL means "not delivered yet" (or not loaded yet).
-- After this, replace the fact load with the new 08-usp-load-fact-parcels.sql and run it.
ALTER TABLE fact.parcels ADD is_on_time bit NULL;
