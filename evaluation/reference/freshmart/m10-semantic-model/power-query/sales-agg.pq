let
    Source = Sql.Database("<your-warehouse-sql-connection-string>", "{{WAREHOUSE}}"),
    fact_sales = Source{[Schema = "fact", Item = "sales"]}[Data],
    #"Grouped Rows" = Table.Group(
        fact_sales,
        {"date_key", "store_key"},
        {
            {"line_amount", each List.Sum([line_amount]), type nullable number},
            {"quantity", each List.Sum([quantity]), Int64.Type},
            {"order_lines", each Table.RowCount(_), Int64.Type}
        }
    )
in
    #"Grouped Rows"
