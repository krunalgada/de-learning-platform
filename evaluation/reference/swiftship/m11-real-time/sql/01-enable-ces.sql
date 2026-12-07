-- Turn on change event streaming for dbo.shipments. Safe to run twice.
-- Before you run it, replace the two placeholders in the DECLARE line with the values from your eventstream:
--   <your-eventstream-namespace>  the host name ending in .servicebus.windows.net
--   <your-event-hub>              the event hub name
-- Run the whole file at once.

-- Where the changes go
DECLARE @destination nvarchar(4000) = N'<your-eventstream-namespace>:9093/<your-event-hub>';

-- Stop before changing anything if the placeholders are still there
IF CHARINDEX(N'<', @destination) > 0
    THROW 50001, N'Replace the two placeholders first.', 1;

-- Stop if you are connected to a database that has no shipments table
IF OBJECT_ID(N'dbo.shipments') IS NULL
    THROW 50002, N'dbo.shipments not found.', 1;

-- 1. Stop if mirroring's change feed is still on: the two cannot run together
IF EXISTS (SELECT 1 FROM sys.databases WHERE name = DB_NAME() AND is_change_feed_enabled = 1 AND is_event_stream_enabled = 0)
    THROW 50000, N'The change feed from mirroring is still on. See the Troubleshoot box, then run this script again.', 1;

-- 2. A database master key, which protects the credential below
IF NOT EXISTS (SELECT 1 FROM sys.symmetric_keys WHERE name = N'##MS_DatabaseMasterKey##')
    CREATE MASTER KEY;

-- 3. Sign in to the eventstream as the SQL server itself
IF NOT EXISTS (SELECT 1 FROM sys.database_scoped_credentials WHERE name = N'ces_eventstream')
    CREATE DATABASE SCOPED CREDENTIAL ces_eventstream WITH IDENTITY = 'Managed Identity';

-- 4. Turn change event streaming on
IF EXISTS (SELECT 1 FROM sys.databases WHERE name = DB_NAME() AND is_event_stream_enabled = 0)
    EXEC sys.sp_enable_event_stream;

-- 5. The stream group (where the changes go) and the table to stream
IF EXISTS (SELECT 1 FROM sys.tables WHERE object_id = OBJECT_ID(N'dbo.shipments') AND is_replicated = 0)
BEGIN
    -- Clear a half-finished run. On a first run this only prints a message that there is no group.
    BEGIN TRY
        EXEC sys.sp_drop_event_stream_group @stream_group_name = N'sg_shipments';
    END TRY
    BEGIN CATCH
        PRINT ERROR_MESSAGE();
    END CATCH;

    EXEC sys.sp_create_event_stream_group
        @stream_group_name = N'sg_shipments',
        @destination_type = N'AzureEventHubs',
        @destination_location = @destination,
        @destination_credential = ces_eventstream;

    EXEC sys.sp_add_object_to_event_stream_group @stream_group_name = N'sg_shipments', @object_name = N'dbo.shipments';
END;

SELECT name, is_event_stream_enabled FROM sys.databases WHERE name = DB_NAME();
