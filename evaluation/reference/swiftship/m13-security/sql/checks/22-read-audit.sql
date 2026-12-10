-- M13-L22 checks. Read only. Run in {{SQL_DB}} as the work user, a few minutes after the queries you want to see.
-- The audit log is a set of files in the storage account. The address below ends at the server's folder,
-- so it reads every audit file for this server, whichever folder inside it they land in.
SELECT TOP (20)
    event_time,
    action_id,
    succeeded,
    server_principal_name,
    statement
FROM sys.fn_get_audit_file
(
    'https://{{STORAGE}}.blob.core.windows.net/sqldbauditlogs/{{SQL_SERVER}}/',
    DEFAULT,
    DEFAULT
)
WHERE statement LIKE N'%customer_contacts%'
  AND statement NOT LIKE N'%fn_get_audit_file%' -- leave out this query itself
ORDER BY event_time DESC;
