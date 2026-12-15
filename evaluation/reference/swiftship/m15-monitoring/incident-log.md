# SwiftShip incident log

## L17: pl_bronze_to_gold failed

- What failed: the fact load step.
- Where it showed: Monitor hub, the failed run, the failed activity, error text about a stored procedure that could not be found.
- Cause: I changed the procedure name on purpose.
- Fix: corrected the name and used Rerun from failed activity. Source control showed no change.
- Prevention: deployment checks that run the pipeline once after a change.

## L18: nb_gold_daily_routes failed

- What failed: the notebook activity.
- Where it showed: the notebook snapshot of the pipeline run, with the failing cell.
- Cause: the default lakehouse was removed.
- Fix: added the lakehouse back as default and reran from the failed activity.
- Prevention: check the default lakehouse after every deployment.

## L19: df_silver_fuel_surcharges failed

- What failed: one table of the dataflow.
- Where it showed: the Status column and Recent runs.
- Cause: a column used by a later step was renamed.
- Fix: undid the rename and refreshed.
- Prevention: change one step at a time and refresh before saving.

## L20: es_vans received bad pings

- Where it showed: Data insights on the destination, plus the runtime logs.
- Cause: pings with a latitude that is text, and one line that is not JSON.
- Fix: stopped the sender and sent normal pings again.

## L21: update policy failure on VanStatus

- Where it showed: .show ingestion failures named the update policy.
- Cause: ParseVanPings gained an extra column on purpose.
- Fix: put the function back as M11 made it.
- Prevention: change the function in a test eventhouse first.
