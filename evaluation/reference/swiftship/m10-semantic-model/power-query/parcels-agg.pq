let
    Source = Sql.Database("<your-warehouse-sql-connection-string>", "{{WAREHOUSE}}"),
    fact_parcels = Source{[Schema = "fact", Item = "parcels"]}[Data],
    #"Grouped Rows" = Table.Group(
        fact_parcels,
        {"date_key", "route_key"},
        {
            {"weight_kg", each List.Sum([weight_kg]), type nullable number},
            {"parcel_rows", each Table.RowCount(_), Int64.Type}
        }
    )
in
    #"Grouped Rows"
