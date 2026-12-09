-- M13-L21 checks. Read only. The work user can read the numbers back; the test user cannot open the key.
OPEN SYMMETRIC KEY sk_member_numbers DECRYPTION BY CERTIFICATE cert_member_numbers;

SELECT TOP (3)
    customer_id,
    member_number_enc,
    CONVERT(nvarchar(20), DECRYPTBYKEY(member_number_enc)) AS member_number
FROM dbo.customer_contacts
ORDER BY customer_id;

CLOSE SYMMETRIC KEY sk_member_numbers;
