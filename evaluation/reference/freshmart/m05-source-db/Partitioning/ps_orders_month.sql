-- ps_orders_month: a partition scheme says WHERE each slice is stored.
-- Azure SQL Database has a single storage group called [PRIMARY], so every
-- slice goes there (ALL TO). The slicing still helps queries that filter by month.
CREATE PARTITION SCHEME ps_orders_month
AS PARTITION pf_orders_month
ALL TO ([PRIMARY]);
