-- M12-L20: a view for the API. Safe to run twice.
CREATE OR ALTER VIEW dbo.v_depot_rating
AS
SELECT d.depot_id,
       d.depot_name,
       COUNT(*) AS feedback_count,
       CAST(AVG(f.rating * 1.0) AS decimal(3, 2)) AS avg_rating
FROM dbo.depots AS d
JOIN dbo.delivery_feedback AS f ON f.depot_id = d.depot_id
GROUP BY d.depot_id, d.depot_name;
GO
