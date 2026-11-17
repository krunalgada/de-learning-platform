# SwiftShip ER diagram

```mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : books
    SHIPMENT ||--|{ PARCEL : contains
    DEPOT ||--o{ ROUTE : starts
    ROUTE ||--o{ SHIPMENT : carries
    CUSTOMER {
        int customer_id PK
        varchar first_name
        varchar city
        varchar account_type
        date joined_on
    }
    SHIPMENT {
        int shipment_id PK
        int customer_id FK
        int route_id FK
        datetime2 booked_ts
        date promised_date
        datetime2 delivered_ts
        varchar status
    }
    PARCEL {
        int parcel_id PK
        int shipment_id FK
        decimal weight_kg
        int length_cm
        int width_cm
        int height_cm
    }
    DEPOT {
        int depot_id PK
        varchar depot_name
        varchar city
        date opened_on
    }
    ROUTE {
        int route_id PK
        int from_depot_id FK
        int to_depot_id FK
        int distance_km
    }
```

How to read it:

- One customer books many shipments, and each shipment is booked by one customer.
- One shipment contains one or more parcels, and each parcel belongs to one shipment.
- One depot starts many routes, and each route starts at one depot.
- One route carries many shipments, and each shipment travels on one route.
- `delivered_ts` is empty until a shipment is delivered.
