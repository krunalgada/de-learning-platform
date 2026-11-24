-- pf_shipments_month: cuts shipments into monthly slices on booked_ts (RANGE RIGHT: each
-- boundary date starts a new slice). Seed bookings cover September and October 2026.
CREATE PARTITION FUNCTION pf_shipments_month (datetime2(0))
AS RANGE RIGHT FOR VALUES
(
    '2026-09-01',
    '2026-10-01',
    '2026-11-01',
    '2026-12-01',
    '2027-01-01'
);
