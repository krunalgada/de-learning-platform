-- M13-L22 checks. Read only. Run in {{SQL_DB}} as the work user, a few minutes after the queries you want to see.
-- The audit log is a file in the storage account; this reads the newest files for this server.
SELECT TOP (20)
    event_time,
    action_id,
    succeeded,
    server_principal_name,
    statement
FROM sys.fn_get_audit_file
(
    'https://{{STORAGE}}.blob.core.windows.net/sqldbauditlogs/{{SQL_SERVER}}/{{SQL_DB}}/SqlDbAuditing_Audit/',
    DEFAULT,
    DEFAULT
)
WHERE statement LIKE N'%customer_contacts%'
ORDER BY event_time DESC;
