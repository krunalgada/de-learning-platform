-- M13-L07. Safe to run twice.
-- 1. Column-level security: the group may read every column of dim.customer except first_name.
--    (A column list in GRANT names the columns that are allowed; every column not listed stays hidden.)
GRANT SELECT ON dim.customer (customer_key, customer_id, city, account_type, valid_from, valid_to, is_current) TO [{{MANAGERS_GROUP}}];

-- 2. Dynamic data masking: default() shows xxxx for a text column. People allowed to see
--    real values (the work user is a workspace admin) are not masked.
ALTER TABLE dim.customer ALTER COLUMN city ADD MASKED WITH (FUNCTION = 'default()');
