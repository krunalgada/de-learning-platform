# large-model (SwiftShip)

## Checklist for scale
- Narrow keys and columns: the model keeps only the star columns.
- Measures, not calculated columns.
- Aggregations: Parcels agg holds 1161 rows for 2746 parcels (grain: date and route).
- Incremental refresh on Parcels agg: 3 years kept, last 10 days refreshed.
- Direct Lake guardrails: checked against the Microsoft Learn table for the trial capacity.

## Tools
- DAX Studio, View Metrics on sm_parcels: noted which column takes the most memory.
- Performance analyzer on rep_parcels: noted the DAX time of one visual.
- Model settings: checked Large semantic model storage format.
