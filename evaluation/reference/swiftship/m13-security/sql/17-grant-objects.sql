-- M13-L17. Run in {{SQL_DB}} as the work user. Safe to run twice: granting the same thing again changes nothing.
-- The role may read what a depot manager needs, and nothing else.
GRANT SELECT ON dbo.depots TO depot_reader;
GRANT SELECT ON dbo.routes TO depot_reader;
GRANT SELECT ON dbo.shipments TO depot_reader;
GRANT SELECT ON dbo.parcels TO depot_reader;

-- DENY always wins over GRANT. Customer names are not for depot managers.
DENY SELECT ON dbo.customers TO depot_reader;
