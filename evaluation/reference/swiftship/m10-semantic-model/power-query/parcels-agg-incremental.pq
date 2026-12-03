let
    Source = Sql.Database("<your-warehouse-sql-connection-string>", "{{WAREHOUSE}}"),
    fact_parcels = Source{[Schema = "fact", Item = "parcels"]}[Data],
    #"Filtered Rows" = Table.SelectRows(
        fact_parcels,
        each [date_key] >= DateKey(RangeStart) and [date_key] < DateKey(RangeEnd)
    ),
    #"Grouped Rows" = Table.Group(
        #"Filtered Rows",
        {"date_key", "route_key"},
        {
            {"weight_kg", each List.Sum([weight_kg]), type nullable number},
            {"parcel_rows", each Table.RowCount(_), Int64.Type}
        }
    )
in
    #"Grouped Rows"
