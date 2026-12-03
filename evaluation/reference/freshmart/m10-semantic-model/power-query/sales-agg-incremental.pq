let
    Source = Sql.Database("<your-warehouse-sql-connection-string>", "{{WAREHOUSE}}"),
    fact_sales = Source{[Schema = "fact", Item = "sales"]}[Data],
    #"Filtered Rows" = Table.SelectRows(
        fact_sales,
        each [date_key] >= DateKey(RangeStart) and [date_key] < DateKey(RangeEnd)
    ),
    #"Grouped Rows" = Table.Group(
        #"Filtered Rows",
        {"date_key", "store_key"},
        {
            {"line_amount", each List.Sum([line_amount]), type nullable number},
            {"quantity", each List.Sum([quantity]), Int64.Type},
            {"order_lines", each Table.RowCount(_), Int64.Type}
        }
    )
in
    #"Grouped Rows"
