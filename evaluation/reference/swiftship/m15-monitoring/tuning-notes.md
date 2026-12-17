# SwiftShip tuning notes

## usp_late_shipments_by_depot

- Found in L03: the actual plan shows a Nested Loops that runs a count once for every route of the depot.
- The logical reads in the Messages tab were high for a report this small, and the number of shipments reads repeated for each route.
- Cause: a correlated subquery in the SELECT list.
- Fix (L06, shipped to test in L07 and released to production in L08): one JOIN and one GROUP BY. The rewrite returned the same rows in both EXCEPT checks and read less.
- Not done: no new index. The missing index suggestion from L04 was read and left alone, because M14 stops a release that removes an object.

## usp_late_shipments_by_depot: shipping (L07)

- Route: branch perf/late-shipments, pull request, sql-ci, merge, then sql-cd to the test database.
- Status: CLOSED. Production has the new procedure: the release was approved, the production tests passed and a second run found nothing left to release.

## Concurrency

- Blocking (L11): a lock stays until the transaction ends, so a second update on route 1 waited. It ended with ROLLBACK in the first window.
- deadlock (L12): two windows touched routes 1 and 2 in opposite order. The database chose a victim and returned error 1205.
- Prevention: always update routes in route_id order, and keep transactions short.

## Fabric

- nb_silver_parcel_shipments (L26): one Spark action fewer after removing a count that read the whole table early.
- df_silver_reference (L27): staging turned off for the queries that write straight to the lakehouse.
- pl_bronze_to_gold (L28): independent activities run side by side, and notebook activities share a session.
- Performance analyzer (L32: slow visual found): the slowest visual on rep_parcels was the one that showed a measure over many routes. Most of its time was in the formula engine.
- Best Practice Analyzer (L33): the rule "Set IsAvailableInMdx to false on non-attribute columns" flagged hidden key columns of Parcels. I will fix the key columns of Parcels in L34.
