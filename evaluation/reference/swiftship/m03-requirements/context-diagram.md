# SwiftShip context diagram

```mermaid
flowchart LR
    Customer[Customer] -->|books shipments| SwiftShip[SwiftShip]
    SwiftShip -->|delivery updates| Customer
    Depot[Depot] -->|scans and handover times| SwiftShip
    SwiftShip -->|routes and expected shipments| Depot
    Carrier[Carrier] -->|rate cards| SwiftShip
    FuelSupplier[Fuel supplier] -->|weekly fuel surcharges| SwiftShip
    SwiftShip -->|daily deliveries and late shipments| DepotManager[Depot manager]
    SwiftShip -->|weekly and monthly reports| Finance[Operations and finance]
```

The middle box is the SwiftShip data platform. Everyone around it is outside the system: customers, depots (outside partners with their own scanners), carriers, the fuel supplier, depot managers, and the operations and finance team.
