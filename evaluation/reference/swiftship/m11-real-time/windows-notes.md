# Windows

- Group by in `es_vans`: count of pings (`pings`) by `run_id` and `route_id`, tumbling 1 minute, by arrival time (not `ping_ts`).
- Output table: `VanPings1m`.
- Run `M11-L05`: all its windows added up give 300 pings.
- A late ping counts in the minute it arrived, not the minute of its `ping_ts`.
