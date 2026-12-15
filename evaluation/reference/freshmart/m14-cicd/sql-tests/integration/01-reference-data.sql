-- Integration test: after a deployment the reference data is all there.
-- It only reads, so it is safe in production.
SET NOCOUNT ON;

IF (SELECT COUNT(*) FROM dbo.stores) <> 40
    THROW 50102, N'Expected 40 stores. Did the post-deployment script run?', 1;

IF (SELECT COUNT(*) FROM dbo.products) <> 120
    THROW 50102, N'Expected 120 products. Did the post-deployment script run?', 1;

PRINT N'PASS: reference data';
