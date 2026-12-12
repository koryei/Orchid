---
name: apisguru-apis-azure-com-logic-2018-07-01-preview-swagger
description: Call the LogicManagementClient API (version 2018-07-01-preview, 93 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-logic-2018-07-01-preview-swagger. Use when a task mentions LogicManagementClient or operations such as OperationsList, IntegrationAccountsListBySubscription, WorkflowsListBySubscription.
---

# LogicManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LogicManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-logic-2018-07-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-logic-2018-07-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 93 shown)

- `OperationsList` — `GET /providers/Microsoft.Logic/operations`: Lists all of the available Logic REST API operations.
- `IntegrationAccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/integrationAccounts`: Gets a list of integration accounts by subscription.
- `WorkflowsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/workflows`: Gets a list of workflows by subscription.
- `IntegrationAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts`: Gets a list of integration accounts by resource group.
- `IntegrationAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Gets an integration account.
- `IntegrationAccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Creates or updates an integration account.
- `IntegrationAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Deletes an integration account.
- `IntegrationAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Updates an integration account.
- `IntegrationAccountAgreementsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements`: Gets a list of integration account agreements.
- `IntegrationAccountAgreementsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements/{agreementName}`: Gets an integration account agreement.
- `IntegrationAccountAgreementsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements/{agreementName}`: Creates or updates an integration account agreement.
- `IntegrationAccountAgreementsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements/{agreementName}`: Deletes an integration account agreement.
- `IntegrationAccountAgreementsListContentCallbackUrl` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements/{agreementName}/listContentCallbackUrl`: Get the content callback url.
- `IntegrationAccountAssembliesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/assemblies`: List the assemblies for an integration account.
- `IntegrationAccountAssembliesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/assemblies/{assemblyArtifactName}`: Get an assembly for an integration account.
- `IntegrationAccountAssembliesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/assemblies/{assemblyArtifactName}`: Create or update an assembly for an integration account.
- `IntegrationAccountAssembliesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/assemblies/{assemblyArtifactName}`: Delete an assembly for an integration account.
- `IntegrationAccountAssembliesListContentCallbackUrl` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/assemblies/{assemblyArtifactName}/listContentCallbackUrl`: Get the content callback url for an integration account assembly.
- `IntegrationAccountBatchConfigurationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/batchConfigurations`: List the batch configurations for an integration account.
- `IntegrationAccountBatchConfigurationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/batchConfigurations/{batchConfigurationName}`: Get a batch configuration for an integration account.
- `IntegrationAccountBatchConfigurationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/batchConfigurations/{batchConfigurationName}`: Create or update a batch configuration for an integration account.
- `IntegrationAccountBatchConfigurationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/batchConfigurations/{batchConfigurationName}`: Delete a batch configuration for an integration account.
- `IntegrationAccountCertificatesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/certificates`: Gets a list of integration account certificates.
- `IntegrationAccountCertificatesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/certificates/{certificateName}`: Gets an integration account certificate.
- `IntegrationAccountCertificatesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/certificates/{certificateName}`: Creates or updates an integration account certificate.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-logic-2018-07-01-preview-swagger/`.
