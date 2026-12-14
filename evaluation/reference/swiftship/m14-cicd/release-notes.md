# SwiftShip release notes (M14-L18)

No ids, tokens or addresses with ids in this file.

## First release

- Approved by: me (my work user), after I read prod-deploy-report.
- The report listed every object as a Create, because production was empty. Three of them: dbo.depots,
  dbo.shipments and dbo.usp_set_depot_target.
- VerifyTest: test matched the dacpac and the integration tests passed.
- Publish: Successfully published database.
- Production tests: the integration tests passed. They only read.
- Production has 12 depots and 30 routes, checked with a query that only reads.
