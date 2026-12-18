%%sql
-- OPTIMIZE joins many small files into fewer big ones. VORDER also sorts and compresses them for faster reads.
-- It rewrites files only: the rows stay exactly the same.
OPTIMIZE gold.daily_route_shipments VORDER;
