-- Negative test: dbo.usp_set_depot_target must refuse a date that is not the first of a month (error 50002).
SET NOCOUNT ON;

DECLARE @passed bit = 0;

BEGIN TRAN;

BEGIN TRY
    EXEC dbo.usp_set_depot_target @depot_id = 1, @target_month = '2027-01-15', @parcels_target = 5000;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50002
        SET @passed = 1;
    ELSE
        PRINT ERROR_MESSAGE();
END CATCH;

IF @@TRANCOUNT > 0 ROLLBACK;

IF @passed = 0
    THROW 50101, N'usp_set_depot_target: expected error 50002 for 15 January.', 1;

PRINT N'PASS: usp_set_depot_target refuses a date in the middle of a month';
