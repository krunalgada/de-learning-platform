-- M13-L17. Run in {{SQL_DB}} as the work user. Safe to run twice: granting the same thing again changes nothing.
-- The role may read what a store manager needs, and nothing else.
GRANT SELECT ON dbo.stores TO store_reader;
GRANT SELECT ON dbo.products TO store_reader;
GRANT SELECT ON dbo.orders TO store_reader;
GRANT SELECT ON dbo.order_lines TO store_reader;

-- DENY always wins over GRANT. Customer names are not for store managers.
DENY SELECT ON dbo.customers TO store_reader;
