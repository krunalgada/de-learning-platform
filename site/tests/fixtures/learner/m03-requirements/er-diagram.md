# ER diagram

```mermaid
erDiagram
    %% SwiftShip data model
    CUSTOMER ||--o{ SHIPMENT : places
    SHIPMENT ||--|{ PARCEL : contains
    DEPOT ||--o{ ROUTE : starts
    ROUTE }o--|| SHIPMENT : carries
    CUSTOMER {
        int customer_id PK
        string name "Full name"
    }
    SHIPMENT {
        int shipment_id PK
        int customer_id FK
    }
    PARCEL {
        int parcel_id PK, FK
    }
    DEPOT {
        int depot_id PK
    }
    ROUTE {
        int route_id PK
    }
```
