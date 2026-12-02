# pl_reference_to_warehouse (SwiftShip)

## Activities
1. Copy data: source Azure SQL view `dbo.v_area_paths`, destination `{{WAREHOUSE}}` table `stg.area_paths` (auto-create table).
2. Copy data: source `dbo.route_groups`, destination `stg.route_groups`.
3. Copy data: source `dbo.route_group_members`, destination `stg.route_group_members`.
Each one runs after the one before it (On success).

## Run
- Run status: Succeeded. Every activity Succeeded.
- The Azure SQL connection is the one from M07.

## Row counts in the warehouse after the run
- stg.area_paths 19
- stg.route_groups 4
- stg.route_group_members 36

## Paused check
- Azure SQL database status after the run: Paused.
