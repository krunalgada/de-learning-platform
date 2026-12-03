# xmla-deploy (SwiftShip)

1. Admin portal, capacity settings, Power BI workloads: XMLA Endpoint set to Read Write.
2. Tabular Editor 2 opened sm_parcels from the workspace endpoint. I read the tree and changed nothing.
3. Deployed a copy named sm_parcels_xmla and saw it in the workspace.
4. Deleted sm_parcels_xmla in the workspace.
5. Set XMLA Endpoint back to Read Only.

I never saved a change into sm_parcels itself: its source of truth is the project in Git.
