-- v_category_paths: every category with its depth, its full path and its department (the depth-1 ancestor).
-- This is a recursive CTE: the anchor row is the top of the tree, the recursive member adds one level per pass.
-- OPTION (MAXRECURSION n) cannot go inside a view; add it to the query that reads the view (default limit: 100 levels).
CREATE VIEW dbo.v_category_paths
AS
WITH tree AS
(
    -- Anchor: the top of the tree (no parent), depth 0
    SELECT
        category_id,
        category_name,
        0                                       AS depth,
        CAST(category_name AS nvarchar(400))    AS path,
        CAST(NULL AS nvarchar(50))              AS department
    FROM dbo.product_categories
    WHERE parent_category_id IS NULL

    UNION ALL

    -- Recursive member: the children of the rows found so far
    SELECT
        c.category_id,
        c.category_name,
        t.depth + 1,
        CAST(t.path + N' > ' + c.category_name AS nvarchar(400)),
        CASE WHEN t.depth = 0 THEN c.category_name ELSE t.department END
    FROM dbo.product_categories AS c
    INNER JOIN tree AS t ON c.parent_category_id = t.category_id
)
SELECT category_id, category_name, depth, path, department
FROM tree;
