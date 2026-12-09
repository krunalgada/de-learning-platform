-- M12-L02 checks. Read only.
SELECT COUNT(*) AS rows_loaded
FROM dbo.delivery_feedback;

SELECT reason, COUNT(*) AS rows_set_aside
FROM dbo.feedback_rejects
GROUP BY reason
ORDER BY reason;

-- The feedback of one depot, back out as JSON.
SELECT d.depot_name,
       JSON_ARRAYAGG(
           JSON_OBJECT('feedback_id': f.feedback_id, 'rating': f.rating, 'text': f.feedback_text)
           ORDER BY f.feedback_id
       ) AS feedback
FROM dbo.delivery_feedback AS f
JOIN dbo.depots AS d ON d.depot_id = f.depot_id
WHERE d.depot_id = 5
GROUP BY d.depot_name;
