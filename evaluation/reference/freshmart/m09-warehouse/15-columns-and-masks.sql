-- M13-L07. Safe to run twice.
-- 1. Column-level security: the group may read every column of dim.product except unit_cost.
--    (A column list in GRANT names the columns that are allowed; every column not listed stays hidden.)
GRANT SELECT ON dim.product (product_key, product_id, product_name, category, is_active, department) TO [{{MANAGERS_GROUP}}];

-- 2. Dynamic data masking: the first letter stays, the rest shows as xxxx. People allowed to see
--    real values (the work user is a workspace admin) are not masked.
ALTER TABLE dim.customer ALTER COLUMN first_name ADD MASKED WITH (FUNCTION = 'partial(1,"xxxx",0)');
