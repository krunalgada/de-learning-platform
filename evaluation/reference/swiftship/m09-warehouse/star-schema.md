# SwiftShip star schema

Grain: one row in `fact.parcels` is one parcel.

```mermaid
erDiagram
    CALENDAR ||--o{ FACT_PARCELS : "booked on"
    DEPOT ||--o{ FACT_PARCELS : "leaves from"
    ROUTE ||--o{ FACT_PARCELS : "travels on"
    CUSTOMER ||--o{ FACT_PARCELS : "sent by"
    CALENDAR {
        int date_key PK
        date calendar_date
        smallint year
        smallint month_number
        varchar month_name
        varchar day_name
        bit is_weekend
    }
    DEPOT {
        bigint depot_key PK
        int depot_id
        varchar depot_name
        varchar city
        date opened_on
    }
    ROUTE {
        bigint route_key PK
        int route_id
        int from_depot_id
        int to_depot_id
        int distance_km
    }
    CUSTOMER {
        bigint customer_key PK
        int customer_id
        varchar first_name
        varchar city
        varchar account_type
        date valid_from
        date valid_to
        bit is_current
    }
    FACT_PARCELS {
        int date_key FK
        bigint depot_key FK
        bigint route_key FK
        bigint customer_key FK
        int shipment_id PK
        int parcel_id PK
        decimal weight_kg
        bit is_delivered
    }
```

## Silver column to star column

| Silver column | Star column |
|---|---|
| `silver.parcel_shipments.booked_date` | `fact.parcels.date_key` (through `dim.calendar`) |
| `silver.parcel_shipments.from_depot_id` | `fact.parcels.depot_key` (through `dim.depot`) |
| `silver.parcel_shipments.route_id` | `fact.parcels.route_key` (through `dim.route`) |
| `silver.parcel_shipments.customer_id` | `fact.parcels.customer_key` (the version true on the booking date) |
| `silver.parcel_shipments.shipment_id`, `parcel_id` | `fact.parcels.shipment_id`, `parcel_id` (degenerate dimension) |
| `silver.parcel_shipments.weight_kg` | `fact.parcels.weight_kg` |
| `silver.parcel_shipments.is_delivered` | `fact.parcels.is_delivered` |

## Slowly changing dimensions

- `dim.customer.account_type` and `city`: Type 2 (keep the old row, add a new one).
- `dim.customer.first_name`: Type 1 (overwrite in every version).
- `dim.depot` and `dim.route`: Type 1.
