-- Add a column to an existing table. NULL means "no value yet", so the rows already there stay valid.
ALTER TABLE dim.product ADD department varchar(50) NULL;
