-- M12-L10: a customer edits one piece of feedback. Only that row is embedded again. Safe to run twice.
UPDATE dbo.delivery_feedback
SET feedback_text = N'The tracking map was easy to follow again today. The updates were even clearer. Please email me at aisha.f@example.com.'
WHERE feedback_id = 9;

UPDATE dbo.delivery_feedback
SET clean_text = ai.redact_text(feedback_text)
WHERE feedback_id = 9;

-- Rebuild the model input. text_hash is left alone: the mismatch is how the change is found.
UPDATE f
SET embed_input = CONCAT(d.depot_name, N' | ', d.city, N' | ', f.clean_text)
FROM dbo.delivery_feedback AS f
JOIN dbo.depots AS d ON d.depot_id = f.depot_id
WHERE f.feedback_id = 9;
GO

EXEC ai.refresh_feedback_embeddings;
GO
