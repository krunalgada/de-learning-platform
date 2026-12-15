-- Integration test: after a deployment the reference data is all there.
-- It only reads, so it is safe in production.
SET NOCOUNT ON;

IF (SELECT COUNT(*) FROM dbo.depots) <> 12
    THROW 50102, N'Expected 12 depots. Did the post-deployment script run?', 1;

IF (SELECT COUNT(*) FROM dbo.routes) <> 30
    THROW 50102, N'Expected 30 routes. Did the post-deployment script run?', 1;

PRINT N'PASS: reference data';
