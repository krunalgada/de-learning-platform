-- ps_shipments_month: where the slices live. Azure SQL Database only has [PRIMARY].
CREATE PARTITION SCHEME ps_shipments_month
AS PARTITION pf_shipments_month
ALL TO ([PRIMARY]);
