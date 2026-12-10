# Workspace roles (M13-L04)

I added the managers group to the SwiftShip workspace as Viewer, waited, and signed in as the test user.

| Try | Result |
|---|---|
| Open the warehouse and the lakehouse items | worked, listed |
| Edit a notebook or run a pipeline | not possible, the buttons are missing |
| Open the report `rep_parcels` | opened; visuals: a data error, because the model reads the warehouse as each viewer |

I then removed the group from the workspace again, so the group reaches only shared items from now on.
