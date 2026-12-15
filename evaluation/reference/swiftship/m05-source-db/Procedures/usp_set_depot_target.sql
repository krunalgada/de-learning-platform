-- usp_set_depot_target: sets one depot's parcel target for one month. Running it again changes the target.
-- Example:  EXEC dbo.usp_set_depot_target @depot_id = 1, @target_month = '2027-01-01', @parcels_target = 5000;
CREATE PROCEDURE dbo.usp_set_depot_target
    @depot_id       int,
    @target_month   date,
    @parcels_target int
AS
BEGIN
    SET NOCOUNT ON;

    -- 50002 is our own error number for "this target makes no sense".
    IF NOT EXISTS (SELECT 1 FROM dbo.depots WHERE depot_id = @depot_id)
        THROW 50002, N'Depot not found.', 1;
    IF @target_month IS NULL OR DAY(@target_month) <> 1
        THROW 50002, N'The target month must be the first day of a month.', 1;

    -- MERGE: update the row if this depot and month have one, otherwise insert it.
    -- HOLDLOCK stops two people inserting the same row at the same moment.
    MERGE dbo.depot_targets WITH (HOLDLOCK) AS t
    USING (VALUES (@depot_id, @target_month, @parcels_target)) AS s (depot_id, target_month, parcels_target)
        ON t.depot_id = s.depot_id AND t.target_month = s.target_month
    WHEN MATCHED THEN
        UPDATE SET parcels_target = s.parcels_target
    WHEN NOT MATCHED THEN
        INSERT (depot_id, target_month, parcels_target) VALUES (s.depot_id, s.target_month, s.parcels_target);
END;
