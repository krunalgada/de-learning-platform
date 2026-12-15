# SwiftShip monitoring plan (R17)

R17: the data team hears about a failed load within minutes, can find and fix the cause, and keeps the slow parts fast enough.

An alert is a message that reaches a person without anyone looking at a screen. A baseline is what normal looks like for one item, written down while it is healthy.

| Item | Success looks like | Baseline (my own numbers) | Who is told |
|---|---|---|---|
| pl_bronze_to_gold | The latest run is Succeeded, and every activity ran | Total time and the longest activity from one healthy run | The data team |
| sm_parcels | The latest refresh is Completed | Refresh time of a healthy run | The data team |
| act_job_alerts | The rule is stopped when I am not testing it | Not applicable | Me |
| sqldb-ss-dev | Paused when I am not working | CPU stays low in the last hour | Me |

## Alerts I set up

- act_job_alerts: an Activator rule that fires when pl_bronze_to_gold fails. It is stopped after each test.
