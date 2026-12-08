-- Turn change event streaming off again. Safe to run twice.
-- A step that fails shows why, and the script still goes on to turn streaming off
IF EXISTS (SELECT 1 FROM sys.tables WHERE object_id = OBJECT_ID(N'dbo.shipments') AND is_replicated = 1)
BEGIN
    BEGIN TRY
        EXEC sys.sp_remove_object_from_event_stream_group @stream_group_name = N'sg_shipments', @object_name = N'dbo.shipments';
    END TRY
    BEGIN CATCH
        PRINT ERROR_MESSAGE();
    END CATCH;
END;

-- If there is no group left, this only prints a message
BEGIN TRY
    EXEC sys.sp_drop_event_stream_group @stream_group_name = N'sg_shipments';
END TRY
BEGIN CATCH
    PRINT ERROR_MESSAGE();
END CATCH;

IF EXISTS (SELECT 1 FROM sys.databases WHERE name = DB_NAME() AND is_event_stream_enabled = 1)
    EXEC sys.sp_disable_event_stream;

IF EXISTS (SELECT 1 FROM sys.database_scoped_credentials WHERE name = N'ces_eventstream')
    DROP DATABASE SCOPED CREDENTIAL ces_eventstream;

SELECT name, is_event_stream_enabled FROM sys.databases WHERE name = DB_NAME();
