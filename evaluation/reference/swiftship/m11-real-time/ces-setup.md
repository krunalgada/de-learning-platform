# Change event streaming: Fabric side

- Eventstream `es_shipment_changes`, custom endpoint `shipments_ces`, published.
- The SQL server's identity is a Contributor on the workspace.
- The namespace and event hub name go in the `DECLARE @destination` line of `sql/01-enable-ces.sql`. They are endpoint names, not secrets.
- Why not the CDC connector: it signs in with a user name and password only, and our server allows Microsoft Entra only.
- Azure SQL was not woken.
