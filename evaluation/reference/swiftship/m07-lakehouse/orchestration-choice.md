# SwiftShip orchestration choice

| Pipeline | How it starts | Why |
|---|---|---|
| pl_sql_full_to_bronze | By hand, or on a weekly timetable | It copies every table again, so I only need it to rebuild bronze, not every day |
| pl_shipments_incremental | Schedule, every night | Shipments are booked all day, and one nightly catch-up is enough |
| pl_land_to_bronze for fuel_surcharges | Event trigger, when a file lands | The file arrives at an unpredictable time, so waiting for it is better than guessing a time |

## Tool I used to run the steps

A pipeline, because the work is copying data on a plan. A notebook would be better for custom code, and Airflow for large webs of jobs.

## Clean up

I turned off the schedule and stopped the event trigger rule when I finished, so nothing runs while I am not looking.
