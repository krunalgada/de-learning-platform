# Search results: SwiftShip

Feedback that should be found, per test query:

| Query | Relevant |
|---|---|
| parcel left in the rain | 69 |
| nobody knocked on my door | 68 |
| days after the promised date | 70 |
| kind helpful driver | 64 |
| delivered to the wrong house | 67 |

Recall@10 and times come from your own run of 15-measure-search.sql and differ between runs,
so this model answer holds none. A good note records, for each of the four methods,
found_out_of_50 and average_milliseconds, and says which method to use when:

- Keyword: exact words and codes such as a tracking reference.
- Exact vector: meaning, on a small table.
- Approximate vector: meaning, when the table is large.
- Hybrid: when people type both codes and descriptions.
