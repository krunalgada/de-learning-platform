-- v_area_paths: every network area with its depth, its full path and its area (the depth-1 ancestor).
-- This is a recursive CTE: the anchor row is the top of the tree, the recursive member adds one level per pass.
-- OPTION (MAXRECURSION n) cannot go inside a view; add it to the query that reads the view (default limit: 100 levels).
CREATE VIEW dbo.v_area_paths
AS
WITH tree AS
(
    -- Anchor: the top of the tree (no parent), depth 0
    SELECT
        area_id,
        area_name,
        0                                  AS depth,
        CAST(area_name AS nvarchar(400))   AS path,
        CAST(NULL AS nvarchar(50))         AS area
    FROM dbo.network_areas
    WHERE parent_area_id IS NULL

    UNION ALL

    -- Recursive member: the children of the rows found so far
    SELECT
        c.area_id,
        c.area_name,
        t.depth + 1,
        CAST(t.path + N' > ' + c.area_name AS nvarchar(400)),
        CASE WHEN t.depth = 0 THEN c.area_name ELSE t.area END
    FROM dbo.network_areas AS c
    INNER JOIN tree AS t ON c.parent_area_id = t.area_id
)
SELECT area_id, area_name, depth, path, area
FROM tree;
