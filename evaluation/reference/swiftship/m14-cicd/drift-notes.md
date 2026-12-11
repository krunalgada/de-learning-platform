# SwiftShip drift notes (M14-L10)

## What I found in test

The drift check listed one difference: a Drop of the index ix_shipments_booked_ts on dbo.shipments.
"Drop" means the database has it and the project does not, so a person added it by hand.

## What I decided

Keep it: reports filter shipments by booking date. I added Indexes/ix_shipments_booked_ts.sql to the project
on a branch, merged it through a pull request, and ran the drift check again. It said CLEAN.

## Expected drift in dev

The dev database has objects from the gen AI and security modules that are deliberately outside the project:
the feedback and policy tables, the search procedures, the data API objects, the sec schema, the roles and
the masks. A comparison with dev lists them. That is expected, and M14 never publishes to dev.
