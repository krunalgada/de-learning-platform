# FreshMart lesson stages

Some lessons show an EARLIER version of a file that the finished project
(`../m05-source-db/`) has in its final form.

- A lesson-specific version lives at `stages/<lessonId>/<same path as in the project>`,
  for example `stages/M05-L04/Tables/products.sql`.
- A lesson block titled `m05-source-db/<path>` is compared with the stage file for
  that lesson if there is one, otherwise with the final file.
- Every stage file must be quoted by a titled block in its own lesson.
- Each stage folder is overlaid on the final project and built with `dotnet build`,
  so a stage must still compile together with everything else.

Module sub-folders: `stages/<lessonId>/m08-transform/` (notebook cells) and
`stages/<lessonId>/m09-warehouse/` (warehouse T-SQL) hold earlier versions of
those modules' scripts. They are not part of the database project; the build
skips them, and `lesson-code-sync.test.ts` checks them against the lesson blocks.
`stages/M05-L09/Scripts/PostDeployment.sql` is the file as M05-L09 shows it,
kept so the Plan 10 reference data does not change that lesson.
`stages/M09-L15/m09-warehouse/06-usp-load-dim-product.sql` is the procedure
before M10-L06 added `unit_cost`. `stages/<lessonId>/m10-semantic-model/` does
the same for the `dax`, `powerquery` and `json` blocks of M10.
`stages/M05-L15/Procedures/usp_top_customers_by_region.sql` is the correlated-subquery
procedure as M05-L15 shows it; M15-L06/L07 replace it with a set-based version, so the
final project holds the new text.
`stages/M08-L11/m08-transform/nb_silver_sales_lines/02-read.py` is the read cell with the
extra `lines.count()`; M15-L25 removes that count, so the final notebook holds the new cell.
