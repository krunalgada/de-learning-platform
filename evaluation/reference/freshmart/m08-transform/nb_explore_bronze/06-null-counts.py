# For each column name in df.columns, count the rows where that column is empty (NULL)
null_counts = [F.count(F.when(F.col(c).isNull(), c)).alias(c) for c in df.columns]
display(df.select(null_counts))
