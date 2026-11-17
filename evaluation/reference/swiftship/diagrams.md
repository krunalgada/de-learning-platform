# SwiftShip diagrams (reference)

Six diagrams, the twins of the FreshMart ones. Reference only, never published.

## 1. Context diagram

```mermaid
flowchart LR
    Customer[Customer] -->|books shipments| SS[SwiftShip data platform]
    SS -->|shipment status and delivery updates| Customer
    Depot[Depot] -->|scans and handover times| SS
    SS -->|routes and expected shipments| Depot
    Carrier[Carrier] -->|rate cards| SS
    FuelSupplier[Fuel supplier] -->|weekly fuel surcharges| SS
    SS -->|daily deliveries and late shipments| DepotManager[Depot manager]
    SS -->|weekly and monthly reports| Operations[Operations and finance]
```

How to read it: the middle box is what we build. Arrows are information moving in or out.

## 2. Conceptual diagram

```mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : books
    SHIPMENT ||--|{ PARCEL : contains
    DEPOT ||--o{ ROUTE : starts
    ROUTE ||--o{ SHIPMENT : carries
```

- A customer books many shipments. A shipment is booked by one customer.
- A shipment contains one or more parcels. A parcel belongs to one shipment.
- A depot starts many routes. A route starts at one depot.
- A route carries many shipments. A shipment travels on one route.

## 3. Logical diagram

```mermaid
erDiagram
    CUSTOMER ||--o{ SHIPMENT : books
    SHIPMENT ||--|{ PARCEL : contains
    DEPOT ||--o{ ROUTE : starts
    ROUTE ||--o{ SHIPMENT : carries
    CUSTOMER {
        id customer_id PK
        text first_name
        text city
        text account_type
        date joined_on
    }
    SHIPMENT {
        id shipment_id PK
        id customer_id FK
        id route_id FK
        timestamp booked_ts
        date promised_date
        timestamp delivered_ts
        text status
    }
    PARCEL {
        id parcel_id PK
        id shipment_id FK
        number weight_kg
        number length_cm
        number width_cm
        number height_cm
    }
    DEPOT {
        id depot_id PK
        text depot_name
        text city
        date opened_on
    }
    ROUTE {
        id route_id PK
        id from_depot_id FK
        id to_depot_id FK
        number distance_km
    }
```

Note: a route has two depot columns (where it starts and where it ends). The "starts" link is the one the brief names; the "ends at" column is a second link to the same table.

## 4. ER diagram

Types: int whole number, varchar text, decimal number with decimals, datetime2 date and time, date a calendar day.

```mermaid
erDiagram
    customers ||--o{ shipments : books
    shipments ||--|{ parcels : contains
    depots ||--o{ routes : starts
    routes ||--o{ shipments : carries
    customers {
        int customer_id PK
        varchar first_name
        varchar city
        varchar account_type
        date joined_on
    }
    shipments {
        int shipment_id PK
        int customer_id FK
        int route_id FK
        datetime2 booked_ts
        date promised_date
        datetime2 delivered_ts
        varchar status
    }
    parcels {
        int parcel_id PK
        int shipment_id FK
        decimal weight_kg
        int length_cm
        int width_cm
        int height_cm
    }
    depots {
        int depot_id PK
        varchar depot_name
        varchar city
        date opened_on
    }
    routes {
        int route_id PK
        int from_depot_id FK
        int to_depot_id FK
        int distance_km
    }
```

Note: `shipments.delivered_ts` is empty until the shipment is delivered.

## 5. Architecture diagram

```mermaid
flowchart LR
    SQL[Azure SQL database] --> ADLS[ADLS Gen2 storage]
    Files[Carrier rate cards and fuel surcharges] --> ADLS
    ADLS --> Bronze
    subgraph Lakehouse[Fabric lakehouse]
        Bronze[Bronze raw] --> Silver[Silver clean] --> Gold[Gold ready to report]
    end
    Gold --> WH[Fabric warehouse]
    WH --> SM[Semantic model]
    SM --> PBI[Power BI reports]
```

## 6. Data-flow diagram

One trip: shipment 1, booked by a customer and delivered late on route 4.

```mermaid
flowchart LR
    A[1 Shipment 1 saved in Azure SQL] --> B[2 Copy lands in ADLS Gen2]
    B --> C[3 Bronze keeps it as received]
    C --> D[4 Silver cleans dates and removes duplicates]
    D --> E[5 Gold adds it to the route 4 late count]
    E --> F[6 Power BI shows the new on-time rate]
```
