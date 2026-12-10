# OneLake security (M13-L09)

Role `DepotManagers` on the SwiftShip lakehouse:

- Permission: Read
- Selected data: table `silver.parcel_shipments`, rows of the England area; folder `Files/landing/fuel_surcharges`
- Member: the managers group

Test user: 1580 rows in the table preview, and only the `fuel_surcharges` folder. The `rate_cards` folder is not there.
