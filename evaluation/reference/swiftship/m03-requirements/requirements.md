# SwiftShip requirements

## Business requirements

| ID | The platform must... | How we test it |
|---|---|---|
| R1 | Show each route's deliveries for the previous day by 7am every morning. | Open the report at 7am: yesterday's totals are there. |
| R2 | Show shipments by route, depot, customer account type and day. | Pick route 4 and day 2026-09-01: the count equals the shipments booked on that route that day in the booking database. |
| R3 | Show the on-time rate (delivered on or before the promised date) for each route and depot. | A route with 10 known delivered shipments, 8 on time, shows 80 percent. |
| R4 | Flag shipments not delivered after their promised date, refreshed at least every hour in office hours. | Let one in-transit shipment pass its promised date: it appears in the list within the hour. |
| R5 | Show the cost per parcel: the carrier price for the parcel's weight band plus that week's fuel surcharge. | A 5 kg parcel on CAR-A shows 6.92 pounds plus the surcharge for its week. |
| R6 | Load carrier rate cards with no duplicate rows and one date format. | Each carrier and weight band appears once, and every date reads year-month-day. |
| R7 | Load weekly fuel surcharges, one value per week. | Pick one week: exactly one percentage is shown. |
| R8 | Keep raw files exactly as received. | The raw copy of a rate card still contains its duplicate rows. |
| R9 | Let a depot manager see only the routes that start at their depot. | Sign in as the Leeds manager: only routes starting at Leeds are visible. |
| R10 | Match the booking system: shipment counts in the report equal those in the booking database for the same day. | Compare the two counts for one day: the difference is zero. |

## Non-functional requirements

| ID | Rule | How we test it |
|---|---|---|
| N1 | Cost: free offers only, and delete or pause anything that bills when I stop. | The billing page shows 0 pounds after cleanup. |
| N2 | Security: no passwords or keys in code or Git. | A search of the repo finds none. |
| N3 | Environments: dev, then test, then prod. Never build straight in prod. | Each change is found in dev and test before prod. |
| N4 | Approvals: test to prod only after someone approves. | The release record shows an approver. |
| N5 | Repeatable: everything can be rebuilt from raw files and code. | Delete built tables, rerun, same totals. |
| N6 | Data quality: bad rows are fixed or set aside, never silently dropped. | Rows in = rows out + rows set aside. |

## Out of scope

- A customer tracking app.
- Driver rosters and payroll.
- Automatic route planning.

## Stakeholders

- Depot manager: yesterday's deliveries and today's late shipments, every morning.
- Operations director: compare routes and depots, weekly.
- Customer service lead: which shipments are late, hourly.
- Finance lead: cost per parcel, monthly.
