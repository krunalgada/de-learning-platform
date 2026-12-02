-- Safe to run twice. A schema is a folder of tables inside the warehouse.
IF SCHEMA_ID('dim') IS NULL EXEC('CREATE SCHEMA dim');    -- dimensions: the "who, what, where, when"
IF SCHEMA_ID('fact') IS NULL EXEC('CREATE SCHEMA fact');  -- facts: the numbers we measure
IF SCHEMA_ID('etl') IS NULL EXEC('CREATE SCHEMA etl');    -- stored procedures that load the star
IF SCHEMA_ID('rpt') IS NULL EXEC('CREATE SCHEMA rpt');    -- views and functions for reports
IF SCHEMA_ID('stg') IS NULL EXEC('CREATE SCHEMA stg');    -- staging: copies of reference tables
