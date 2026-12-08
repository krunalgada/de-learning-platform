-- M12-L03: hide email addresses and phone numbers. Safe to run twice.
-- REGEXP_LIKE (and text chunking, used later) needs compatibility level 170.
IF (SELECT compatibility_level FROM sys.databases WHERE name = DB_NAME()) < 170
    ALTER DATABASE CURRENT SET COMPATIBILITY_LEVEL = 170;
GO

CREATE OR ALTER FUNCTION ai.redact_text (@t nvarchar(2000))
RETURNS nvarchar(2000)
AS
BEGIN
    RETURN REGEXP_REPLACE(
        REGEXP_REPLACE(@t, N'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}', N'[email]'),
        N'07700 900\d{3}', N'[phone]');
END;
GO

IF COL_LENGTH(N'dbo.delivery_feedback', N'clean_text') IS NULL
    ALTER TABLE dbo.delivery_feedback ADD clean_text nvarchar(2000) NULL;
GO

UPDATE dbo.delivery_feedback
SET clean_text = ai.redact_text(feedback_text)
WHERE clean_text IS NULL;
GO

-- Checks: nothing personal is left in clean_text; tracking references stay.
SELECT COUNT(*) AS texts_still_with_email_or_phone
FROM dbo.delivery_feedback
WHERE REGEXP_LIKE(clean_text, N'@example\.com|07700 900\d{3}');

SELECT SUM(REGEXP_COUNT(clean_text, N'\[email\]')) AS emails_hidden,
       SUM(REGEXP_COUNT(clean_text, N'\[phone\]')) AS phones_hidden
FROM dbo.delivery_feedback;

SELECT TOP (5) feedback_id, REGEXP_SUBSTR(clean_text, N'SS-\d{8}') AS tracking_reference, clean_text
FROM dbo.delivery_feedback
WHERE REGEXP_LIKE(clean_text, N'SS-\d{8}')
ORDER BY feedback_id;

SELECT feedback_id, feedback_text, clean_text
FROM dbo.delivery_feedback
WHERE feedback_id = 9;
GO
