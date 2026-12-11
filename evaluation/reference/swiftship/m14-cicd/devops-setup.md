# SwiftShip Azure DevOps set-up (M14-L12 to M14-L14)

No ids, tokens or addresses with ids in this file.

## Organization and project

- Organization: the same one I made for the course (shared with FreshMart).
- Project: ss-release, private.
- Billing: linked to my pay-as-you-go subscription. Parallel jobs shows one free Microsoft-hosted job.
  I did not buy any.

## Service connection

- Name: sc-sql-prod. Identity type: managed identity, manual. Credential: workload identity federation, so
  there is no secret.
- Identity: id-ss-release-prod. It is db_owner in sqldb-ss-prod and can only read sqldb-ss-test.
- "Grant access permission to all pipelines" is off. Only the release pipeline is authorized.

## Environments and checks

| Environment | Checks |
|---|---|
| test | none |
| prod | Approvals: me. I may approve my own run, because I am a team of one. |

| Service connection | Checks |
|---|---|
| sc-sql-prod | Branch control: only refs/heads/main. "Verify branch protection" off, because GitHub Free cannot report it. |
