# SwiftShip access matrix (M13-L01)

Who may reach what. The test user plays a depot manager for the England area. Every grant goes to a group, never to a person.

| Layer | Work user | Managers group (test user) | Data owners group (work user) |
|---|---|---|---|
| Workspace | Admin | no role | no role |
| Shared items | all | warehouse, lakehouse, report (Read only) | none |
| Warehouse objects | all | `fact`, `rpt` views, `dim.calendar`, `dim.depot`, `dim.route`; `stg` and `etl` denied | none |
| Warehouse columns | all | `dim.customer` without `first_name`; `city` masked | none |
| Warehouse rows | all (area `*`) | England depots and their parcels | none |
| OneLake | all | `DepotManagers` role: England rows, the fuel surcharges folder | none |
| Semantic model | all | `Depot manager` role: England rows, no `first_name` | none |
| Azure SQL source | server admin | `depot_reader`: no customers table, England shipments | none |
| Data API | all | `authenticated` role with a token | none |
| Certification | none | none | may certify |

The test user must never see the `rate_cards` folder or the customer first names.
