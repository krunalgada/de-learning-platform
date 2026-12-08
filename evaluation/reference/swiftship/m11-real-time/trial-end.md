# When the Fabric trial ends

Trial days left: read from the account menu and written here before a break.

## Stopped now
- The simulator, the dashboard tab and the `act_late_shipments` rule.
- The `es_vans` destinations that have a switch.
- `van_app`, `van_eventhouse` and `es_shipment_changes` have no switch, and nothing sends to them.

## Stops when the trial ends
- Everything that needs Fabric capacity: events flowing, queries, the dashboard, the notebook.
- Items are kept for a short time (plan on 7 days), then may be deleted, with their data.

## Stays
- This repo: simulator, KQL, SQL, notebook, notes.

## How to resume
- Capacity still there: switch each destination back on and choose When streaming was last stopped or Now.
- Items deleted: build them again from this repo and the M11 lessons.
