-- Run once. A schema is a folder of tables inside the warehouse.
CREATE SCHEMA dim;   -- dimensions: the "who, what, where, when"
CREATE SCHEMA fact;  -- facts: the numbers we measure
CREATE SCHEMA etl;   -- stored procedures that load the star
CREATE SCHEMA rpt;   -- views and functions for reports
CREATE SCHEMA stg;   -- staging: copies of reference tables
