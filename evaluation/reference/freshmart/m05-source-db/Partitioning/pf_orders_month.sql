-- pf_orders_month: a partition function says WHERE to cut a big table into slices.
-- RANGE RIGHT means each boundary date starts a new slice: an order paid on
-- 2026-10-01 07:00 lands in the October slice. Our seed data covers September
-- and October 2026; the extra boundaries leave room for the next months.
CREATE PARTITION FUNCTION pf_orders_month (datetime2(0))
AS RANGE RIGHT FOR VALUES
(
    '2026-09-01',
    '2026-10-01',
    '2026-11-01',
    '2026-12-01',
    '2027-01-01'
);
