-- M12-L05 checks. Read only.
SELECT OBJECTPROPERTYEX(OBJECT_ID(N'dbo.delivery_feedback'), 'TableFulltextPopulateStatus') AS populate_status,
       OBJECTPROPERTYEX(OBJECT_ID(N'dbo.delivery_feedback'), 'TableFulltextItemCount') AS rows_indexed;

-- CONTAINS looks for the exact word.
SELECT COUNT(*) AS feedback_with_the_word
FROM dbo.delivery_feedback
WHERE CONTAINS(clean_text, N'damaged');

-- FREETEXT also matches other forms of the words.
SELECT TOP (5) feedback_id, clean_text
FROM dbo.delivery_feedback
WHERE FREETEXT(clean_text, N'damaged parcel')
ORDER BY feedback_id;

-- CONTAINSTABLE gives each match a rank: higher is a better match.
SELECT TOP (5) f.feedback_id, k.[RANK] AS match_rank, f.clean_text
FROM CONTAINSTABLE(dbo.delivery_feedback, clean_text, N'damaged OR crushed') AS k
JOIN dbo.delivery_feedback AS f ON f.feedback_id = k.[KEY]
ORDER BY k.[RANK] DESC, f.feedback_id;
