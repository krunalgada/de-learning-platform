# SwiftShip monitoring review (M15-L35)

## R17, line by line

| The test says | Where I proved it |
|---|---|
| A failed pipeline is noticed within minutes | The Activator rule fired in L20 |
| Someone can find the cause of a failure | L20 to L24: each failure found in the Monitor hub or the eventhouse |
| Slow queries are found and made faster | L03 to L08 for the report procedure, L29 to L30 for the warehouse |
| Nothing is left running | The off-list below |

## The off-list

- Workspace monitoring collection: off in Workspace settings.
- The Activator rule: stopped.
- The van destination of es_vans: inactive.
- No diagnostic setting and no Log Analytics workspace.
- No Extended Events session.
- All three databases show Paused.

## What the next deployment pipeline run will carry

The tuned notebook, dataflow and pipeline, and the model change. After it I check the default lakehouse, the refresh and the Store manager role.
