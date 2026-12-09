# Deploying the API: SwiftShip (not done for real)

1. Build an image that holds /App/dab-config.json and push it to Azure Container Registry.
2. Create a Container App with a system-assigned identity.
3. In the database: create a user for that identity, give it db_datareader and
   GRANT EXECUTE on ai.search_feedback, GRANT EXECUTE ON EXTERNAL MODEL::embed_model
   and GRANT REFERENCES ON DATABASE SCOPED CREDENTIAL for the Azure OpenAI address.
4. Set SS_SQL_CONNECTION to use Authentication=Active Directory Managed Identity.
5. Turn on ingress and make a test call.

Dev first, then Test, then Prod with an approval. A real API also needs sign-in and roles.

## Cleanup

I ran 21-remove-openai.ps1. The Azure OpenAI resource is deleted and purged.
The search and answer procedures now fail, which is expected.
