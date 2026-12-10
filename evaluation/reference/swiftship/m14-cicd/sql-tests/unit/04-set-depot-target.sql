-- Unit test: dbo.usp_set_depot_target adds a target, and setting it again changes the same row.
SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRAN;

EXEC dbo.usp_set_depot_target @depot_id = 1, @target_month = '2027-01-01', @parcels_target = 1;
EXEC dbo.usp_set_depot_target @depot_id = 1, @target_month = '2027-01-01', @parcels_target = 5000;

IF (SELECT COUNT(*) FROM dbo.depot_targets WHERE depot_id = 1 AND target_month = '2027-01-01') <> 1
    THROW 50100, N'usp_set_depot_target: depot 1 should have exactly one target for January 2027.', 1;

IF NOT EXISTS (SELECT 1 FROM dbo.depot_targets
               WHERE depot_id = 1 AND target_month = '2027-01-01' AND parcels_target = 5000)
    THROW 50100, N'usp_set_depot_target: the second call should have changed the target to 5000.', 1;

PRINT N'PASS: usp_set_depot_target';
ROLLBACK;
