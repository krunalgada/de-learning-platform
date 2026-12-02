-- Type 2 dimension: when a customer's loyalty_tier or city changes, keep the old row and add a new one.
-- first_name is Type 1: a fixed spelling overwrites it in every version.
-- @load_date is the day the change is recorded; leave it out and it is today (UTC).
-- Safe to run twice: the second run changes 0 rows. Three statements, not one MERGE (see the lesson).
-- Run the next line on its own first, then run the CREATE PROCEDURE block.
DROP PROCEDURE IF EXISTS etl.usp_load_dim_customer;

CREATE PROCEDURE etl.usp_load_dim_customer
    @load_date date = NULL
AS
BEGIN
    DECLARE @names_fixed int;
    DECLARE @versions_expired int;
    DECLARE @versions_added int;

    SET @load_date = ISNULL(@load_date, CAST(SYSUTCDATETIME() AS date));

    -- 1. Type 1: overwrite first_name in every version where it differs.
    UPDATE t
    SET t.first_name = CAST(s.first_name AS varchar(50))
    FROM dim.customer AS t
    INNER JOIN {{LAKEHOUSE}}.silver.customers AS s
        ON s.customer_id = t.customer_id
    WHERE t.customer_id <> -1
      AND t.first_name <> CAST(s.first_name AS varchar(50));

    SET @names_fixed = @@ROWCOUNT;

    -- 2. Type 2: close the current version when loyalty_tier or city changed.
    UPDATE t
    SET t.valid_to = DATEADD(day, -1, @load_date),
        t.is_current = 0
    FROM dim.customer AS t
    INNER JOIN {{LAKEHOUSE}}.silver.customers AS s
        ON s.customer_id = t.customer_id
    WHERE t.customer_id <> -1
      AND t.is_current = 1
      AND (t.loyalty_tier <> CAST(s.loyalty_tier AS varchar(10)) OR t.city <> CAST(s.city AS varchar(50)));

    SET @versions_expired = @@ROWCOUNT;

    -- 3. Add a current version for every customer who has none: new customers and the ones just closed.
    --    A customer we have never seen starts on 1900-01-01 so every old order can find them.
    INSERT INTO dim.customer (customer_id, first_name, city, loyalty_tier, valid_from, valid_to, is_current)
    SELECT
        CAST(s.customer_id AS int),
        CAST(s.first_name AS varchar(50)),
        CAST(s.city AS varchar(50)),
        CAST(s.loyalty_tier AS varchar(10)),
        CASE WHEN seen.customer_id IS NULL THEN CAST('1900-01-01' AS date) ELSE @load_date END,
        CAST('9999-12-31' AS date),
        1
    FROM {{LAKEHOUSE}}.silver.customers AS s
    LEFT JOIN (SELECT DISTINCT customer_id FROM dim.customer) AS seen
        ON seen.customer_id = s.customer_id
    WHERE NOT EXISTS
    (
        SELECT 1
        FROM dim.customer AS c
        WHERE c.customer_id = s.customer_id
          AND c.is_current = 1
    );

    SET @versions_added = @@ROWCOUNT;

    SELECT
        @names_fixed AS names_fixed,
        @versions_expired AS versions_expired,
        @versions_added AS versions_added,
        COUNT(*) AS dim_customer_rows
    FROM dim.customer;
END;
