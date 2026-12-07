-- Turn change event streaming off again. Safe to run twice.
IF EXISTS (SELECT 1 FROM sys.databases WHERE name = DB_NAME() AND is_event_stream_enabled = 1)
BEGIN
    IF EXISTS (SELECT 1 FROM sys.tables WHERE object_id = OBJECT_ID(N'dbo.orders') AND is_replicated = 1)
        EXEC sys.sp_remove_object_from_event_stream_group @stream_group_name = N'sg_orders', @object_name = N'dbo.orders';

    IF EXISTS (SELECT 1 FROM changefeed.change_feed_table_groups WHERE table_group_name = N'sg_orders')
        EXEC sys.sp_drop_event_stream_group @stream_group_name = N'sg_orders';

    EXEC sys.sp_disable_event_stream;
END;

IF EXISTS (SELECT 1 FROM sys.database_scoped_credentials WHERE name = N'ces_eventstream')
    DROP DATABASE SCOPED CREDENTIAL ces_eventstream;

SELECT name, is_event_stream_enabled FROM sys.databases WHERE name = DB_NAME();
