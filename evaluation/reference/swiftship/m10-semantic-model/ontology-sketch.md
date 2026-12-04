# ontology-sketch (SwiftShip)

A sketch of the SwiftShip business words and how they connect. Read-only: nothing is built in Fabric.

```mermaid
erDiagram
    CUSTOMER ||--o{ PARCEL : sends
    DEPOT ||--o{ PARCEL : "ships from"
    ROUTE ||--o{ PARCEL : carries
    DEPOT ||--o{ ROUTE : starts
    DEPOT {
        int depot_id
        string depot_name
        string area
    }
    ROUTE {
        int route_id
        int distance_km
    }
    PARCEL {
        int parcel_id
        decimal weight_kg
    }
    CUSTOMER {
        int customer_key
        int customer_id
        string account_type
    }
```

The Depot to Route line comes from the business brief; sm_parcels has no relationship for it.

## Binding to the semantic model

| Entity type | Model table in sm_parcels | Key |
|---|---|---|
| Depot | Depot | depot_id |
| Route | Route | route_id |
| Parcel | Parcels | parcel_id |
| Customer | Customer | customer_key |

## Metric

On-time rate is a metric on the Parcel entity type. In the M10-L07 query it gave 82.5% for all routes.

## Why SwiftShip does not build it yet

- The ontology item is in preview and can change.
- A Fabric administrator must turn on two tenant settings.
- The Microsoft Learn pages checked for this lesson do not say whether a trial capacity is enough.
