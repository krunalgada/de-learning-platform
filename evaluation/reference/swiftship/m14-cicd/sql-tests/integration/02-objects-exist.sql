-- Integration test: every table, view, function and procedure of the project exists.
-- It only reads, so it is safe in production. Add a line here when you add an object to the project.
SET NOCOUNT ON;

DECLARE @missing nvarchar(2000);

SELECT @missing = STRING_AGG(expected.name, N', ')
FROM (VALUES
    -- tables
    (N'customers'),
    (N'depot_targets'),
    (N'depots'),
    (N'network_areas'),
    (N'parcels'),
    (N'route_group_members'),
    (N'route_groups'),
    (N'routes'),
    (N'shipment_status_log'),
    (N'shipments'),
    -- views
    (N'v_area_paths'),
    (N'v_daily_depot_bookings'),
    -- functions
    (N'fn_parcel_volume_cm3'),
    (N'fn_route_shipments'),
    -- procedures
    (N'usp_book_shipment'),
    (N'usp_late_shipments_by_depot'),
    (N'usp_set_depot_target')
) AS expected (name)
WHERE NOT EXISTS (SELECT 1 FROM sys.objects AS o
                  WHERE o.schema_id = SCHEMA_ID(N'dbo') AND o.name = expected.name);

IF @missing IS NOT NULL
BEGIN
    DECLARE @message nvarchar(2048) = N'Missing objects: ' + @missing;
    THROW 50102, @message, 1;
END;

PRINT N'PASS: all objects exist';
