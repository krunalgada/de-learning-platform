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
