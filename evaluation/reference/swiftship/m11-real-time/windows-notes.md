# Windows

- Group by in `es_vans`: count of pings (`pings`) by `run_id` and `route_id`, tumbling 1 minute, on `ping_ts`.
- Output table: `VanPings1m`.
- Run `M11-L05`: all its windows added up give 300 pings.
- One window can still change after it first appears, because some pings arrive late.
