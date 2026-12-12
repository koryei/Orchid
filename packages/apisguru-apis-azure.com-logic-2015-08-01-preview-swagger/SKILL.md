---
name: apisguru-apis-azure-com-logic-2015-08-01-preview-swagger
description: Call the LogicManagementClient API (version 2015-08-01-preview, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-logic-2015-08-01-preview-swagger. Use when a task mentions LogicManagementClient or operations such as IntegrationAccountsListBySubscription, IntegrationAccountsListByResourceGroup, IntegrationAccountsGet.
---

# LogicManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LogicManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 27 shown)

- `IntegrationAccountsListBySubscription` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Logic/integrationAccounts`: Gets a list of integration accounts by subscription.
- `IntegrationAccountsListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts`: Gets a list of integration accounts by resource group.
- `IntegrationAccountsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Gets an integration account.
- `IntegrationAccountsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Creates or updates an integration account.
- `IntegrationAccountsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Deletes an integration account.
- `IntegrationAccountsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}`: Updates an integration account.
- `IntegrationAccountAgreementsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements`: Gets a list of integration account agreements.
- `IntegrationAccountAgreementsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements/{agreementName}`: Gets an integration account agreement.
- `IntegrationAccountAgreementsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements/{agreementName}`: Creates or updates an integration account agreement.
- `IntegrationAccountAgreementsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/agreements/{agreementName}`: Deletes an integration account agreement.
- `IntegrationAccountCertificatesList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/certificates`: Gets a list of integration account certificates.
- `IntegrationAccountCertificatesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/certificates/{certificateName}`: Gets an integration account certificate.
- `IntegrationAccountCertificatesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/certificates/{certificateName}`: Creates or updates an integration account certificate.
- `IntegrationAccountCertificatesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/certificates/{certificateName}`: Deletes an integration account certificate.
- `IntegrationAccountsListCallbackUrl` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/listCallbackUrl`: Lists the integration account callback URL.
- `IntegrationAccountMapsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/maps`: Gets a list of integration account maps.
- `IntegrationAccountMapsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/maps/{mapName}`: Gets an integration account map.
- `IntegrationAccountMapsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/maps/{mapName}`: Creates or updates an integration account map.
- `IntegrationAccountMapsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/maps/{mapName}`: Deletes an integration account map.
- `IntegrationAccountPartnersList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/partners`: Gets a list of integration account partners.
- `IntegrationAccountPartnersGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/partners/{partnerName}`: Gets an integration account partner.
- `IntegrationAccountPartnersCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/partners/{partnerName}`: Creates or updates an integration account partner.
- `IntegrationAccountPartnersDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/partners/{partnerName}`: Deletes an integration account partner.
- `IntegrationAccountSchemasList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/schemas`: Gets a list of integration account schemas.
- `IntegrationAccountSchemasGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Logic/integrationAccounts/{integrationAccountName}/schemas/{schemaName}`: Gets an integration account schema.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/`.
