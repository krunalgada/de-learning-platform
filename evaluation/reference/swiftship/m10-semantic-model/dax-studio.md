# dax-studio (SwiftShip)

## Connection
- DAX Studio, Power BI connection, the workspace XMLA address, signed in as the work user. Model sm_parcels.

## Query
- queries/xmla-check.dax: shipments on route 4 on 2026-09-01 = 1 (the same as in DAX query view).

## Server Timings
- Turned on, ran the query again. The timings pane splits the time into the part that reads the data and the
  part that does the calculation. On a model this small both are tiny.

## When to use which tool
- DAX Studio: run and time queries. Tabular Editor 2: edit and deploy model objects. SSMS: look at the
  server and run scripts against it.
