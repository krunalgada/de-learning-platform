# SwiftShip workspace settings

| Setting | What it does | My value |
|---|---|---|
| Spark starter pool | Gives notebooks a ready Spark cluster that starts in seconds | Kept the default |
| Spark runtime version | Chooses the Spark and library versions every notebook uses | Kept the default |
| Idle session timeout | Stops a forgotten Spark session so it stops using compute | Shortened to 10 minutes |
| OneLake file explorer access | Lets tools outside the browser read the lakehouse files | Left as it was |
| Domain | Groups workspaces by business area for governance | None yet, read only |
| Data workflows | Runs Apache Airflow jobs inside Fabric | Looked only, did not create one |

I changed only the idle timeout, because a session I forget about costs capacity for nothing.
