# Transformation tool choice (SwiftShip)

| Tool | Good for | SwiftShip use |
|---|---|---|
| Notebook (PySpark / Spark SQL) | Code, joins across big tables, MERGE, partitioned writes, logic you want to test and rerun | Rate cards cleaning, shipments and parcels MERGE, parcel_shipments join, the two gold tables |
| Dataflow Gen2 | Small reference tables, type changes and simple steps by clicking, column profiling | routes, depots and customers to silver; fuel surcharges (one value per week) |
| T-SQL in a warehouse (M09) | Star schema, stored procedures, people who know SQL well | Later: the warehouse dimensions and facts built from silver |
| KQL (M11) | Streaming and time-series events that arrive every second | Later: live parcel scan events, not these daily tables |

## My choice
- Routes, depots and customers are small and only need types changed, so a dataflow is enough and easy to read.
- Shipments and parcels need a lookback window and a MERGE, and the gold tables need joins and partitions, so they are notebooks.
- I do not use a warehouse or KQL in M08: the warehouse comes in M09 and streaming data in M11.
