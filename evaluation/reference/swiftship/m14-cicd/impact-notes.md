# SwiftShip impact analysis (M14-L17)

Item looked at before the change: the semantic model sm_parcels.

| Question | Answer |
|---|---|
| What sits directly on it | the report rep_parcels |
| Other workspaces affected | none |
| Who would be told | me; I read the Notify contacts form and did not send it |

The change only adds a measure, Parcels per shipment. Nothing downstream uses it yet, so nothing can break.
Renaming or removing a measure would be different: every visual that uses it would stop working.
