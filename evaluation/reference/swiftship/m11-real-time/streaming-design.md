# SwiftShip streaming design: late shipments (R4)

| Question | Answer |
|---|---|
| Source | The vans: one ping is one event (`gps_simulator.py` plays them) |
| Engine | Eventstream carries the events; the eventhouse answers with KQL |
| Where events are stored | Eventhouse `eh_ss` (table `VanPings`) |
| Why | Dispatch needs to see a late shipment within minutes, not after the next hourly load |

Event time is `ping_ts` (when the van sent its position). Arrival time is `sent_ts`.

## What was built

- Eventstream `es_vans` (source `van_app`) into `VanPings`, `VanPings1m` and `bronze.van_pings`.
- `VanStatus`, `PingsPerRoute5m` and `LateShipments()` in the eventhouse.
- Dashboard `rtd_vans`, alert `act_late_shipments` (stopped), notebook `nb_van_stream`.
- Change event streaming from `dbo.shipments` into `es_shipment_changes` (turned off again).
