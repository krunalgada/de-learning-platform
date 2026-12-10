-- M13-L06. Safe to run twice. The schema "sec" holds the security tables and functions.
IF SCHEMA_ID('sec') IS NULL EXEC('CREATE SCHEMA sec');
