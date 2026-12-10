-- M13-L17 checks. Read only. What the depot_reader role may and may not do, object by object.
SELECT
    pr.name AS role_name,
    pe.state_desc AS decision,
    pe.permission_name,
    OBJECT_SCHEMA_NAME(pe.major_id) + N'.' + OBJECT_NAME(pe.major_id) AS object_name
FROM sys.database_permissions AS pe
INNER JOIN sys.database_principals AS pr ON pr.principal_id = pe.grantee_principal_id
WHERE pr.name = N'depot_reader'
  AND pe.class = 1
ORDER BY object_name, pe.permission_name;
