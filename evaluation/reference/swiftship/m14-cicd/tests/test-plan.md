# SwiftShip database test plan

| Level | What it catches | Where it runs | Who reads the result |
|---|---|---|---|
| Build | SQL that does not compile, or names something that does not exist | On every pull request (`sql-ci`) | The person who opened the pull request |
| Unit | One function or procedure giving the wrong answer, or accepting bad input | The test database, after every merge (`sql-cd`) | The person who merged |
| Integration | A deployment that left objects or reference data missing | The test database after every merge; test and production during a release | The person who merged, and the release approver |

## Rules

- A unit test works inside a transaction and rolls it back. It leaves no rows behind.
- A unit test adds any row it needs itself, and only when the row is missing: the test database has no customers.
- A negative test passes only when the expected error number comes back.
- Our integration tests only read. They are the only kind that runs in production.
- No test ever runs against production data to change it.
