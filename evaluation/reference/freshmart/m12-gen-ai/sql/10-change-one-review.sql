-- M12-L10: a customer edits one review. Only that row is embedded again. Safe to run twice.
UPDATE dbo.product_reviews
SET review_text = N'Great value on baguette again this week. The price went down since my last visit.'
WHERE review_id = 10;

UPDATE dbo.product_reviews
SET clean_text = ai.redact_text(review_text)
WHERE review_id = 10;

-- Rebuild the model input. text_hash is left alone: the mismatch is how the change is found.
UPDATE r
SET embed_input = CONCAT(p.product_name, N' | ', p.category, N' | ', r.clean_text)
FROM dbo.product_reviews AS r
JOIN dbo.products AS p ON p.product_id = r.product_id
WHERE r.review_id = 10;
GO

EXEC ai.refresh_review_embeddings;
GO
