# SwiftShip workspace settings

| Setting | What it does | My value |
|---|---|---|
| Spark starter pool | Gives notebooks a ready Spark cluster that starts in seconds | Kept the default |
| Spark runtime version | Chooses the Spark and library versions every notebook uses | Kept the default |
| Spark session timeout | Stops a forgotten Spark session so it stops using compute | Shortened to 10 minutes |
| Add diagnostic events to a lakehouse | Writes the workspace's diagnostic events into a lakehouse so they can be read later | Left it Off |
| Domain | Groups workspaces by business area for governance | None yet, read only |
| Data workflows | Runs Apache Airflow jobs inside Fabric | Looked only, did not create one |

I changed only the Spark session timeout, because a session I forget about costs capacity for nothing.
