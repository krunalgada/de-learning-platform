# ontology-sketch (SwiftShip)

A sketch of the SwiftShip business words and how they connect. Read-only: nothing is built in Fabric.

```mermaid
erDiagram
    CUSTOMER ||--o{ PARCEL : sends
    DEPOT ||--o{ PARCEL : "ships from"
    ROUTE ||--o{ PARCEL : carries
    DEPOT ||--o{ ROUTE : starts
    DEPOT {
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
        int customer_id
        string account_type
    }
```

## Binding to the semantic model

| Entity type | Model table in sm_parcels |
|---|---|
| Depot | Depot |
| Route | Route |
| Parcel | Parcels |
| Customer | Customer |

A measure such as On-time rate would belong to the Parcel entity.
