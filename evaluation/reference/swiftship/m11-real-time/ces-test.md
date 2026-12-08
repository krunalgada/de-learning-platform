# Change event streaming test

- Ran `01-enable-ces.sql`, `02-test-shipment.sql`, `03-disable-ces.sql`.
- Data preview showed three events for shipment 900001: `INS`, `UPD`, `DEL`.
- After script 03: `is_event_stream_enabled = 0`.
- Disconnected, and the database status was Paused afterwards.
