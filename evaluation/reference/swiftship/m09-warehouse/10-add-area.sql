-- Add a column to an existing table. NULL means "no value yet", so the rows already there stay valid.
ALTER TABLE dim.depot ADD area varchar(50) NULL;
