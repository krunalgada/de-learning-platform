# Lakehouse destination

- Added to `es_vans`: lakehouse `lh_ss`, schema `bronze`, table `van_pings`, JSON.
- Test run: `--run-id M11-L10 --seed 10 --max-events 200`.
- The table has 200 rows for that run.
- Why two destinations: the eventhouse answers questions in seconds; the lakehouse keeps a Delta table for Spark and the warehouse.
