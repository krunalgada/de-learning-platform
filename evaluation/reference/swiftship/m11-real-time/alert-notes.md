# Alert act_late_shipments

- Query: `kql/alert-late-shipments.kql`, run every 1 minute from `kqs_vans`.
- Action: email to myself.
- Test: the simulator with `--scenario late`.
- Late shipments named: 500004, 500012 and 500023.
- The rule is stopped.
