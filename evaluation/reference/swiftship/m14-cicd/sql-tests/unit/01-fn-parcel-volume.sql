-- Unit test: dbo.fn_parcel_volume_cm3 gives length times width times height.
-- It leaves no rows behind.
SET NOCOUNT ON;
SET XACT_ABORT ON; -- if the test fails, the transaction is rolled back too

BEGIN TRAN;

-- Arrange and act: one box of a known size, 30 x 20 x 10 cm.
DECLARE @volume bigint = dbo.fn_parcel_volume_cm3(30, 20, 10);

-- Assert.
IF @volume IS NULL OR @volume <> 6000
    THROW 50100, N'fn_parcel_volume_cm3: a 30 x 20 x 10 box should be 6000 cm3.', 1;

PRINT N'PASS: fn_parcel_volume_cm3';
ROLLBACK;
