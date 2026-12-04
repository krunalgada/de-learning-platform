# storage-mode (SwiftShip)

Choice for sm_parcels: Direct Lake on OneLake.

Reason: the star already sits in the warehouse as Delta tables in OneLake, so the model reads them without
copying the data, and there is no fall back to DirectQuery.

Tables chosen when the model was created (7): dim.calendar, dim.depot, dim.route, dim.customer,
fact.parcels, dim.route_group, dim.route_group_bridge.
