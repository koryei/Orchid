---
name: apisguru-apis-azure-com-billing-2019-10-01-preview-swagger
description: Call the BillingManagementClient API (version 2019-10-01-preview, 100 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-billing-2019-10-01-preview-swagger. Use when a task mentions BillingManagementClient or operations such as BillingAccountsList, BillingAccountsGet, BillingAccountsUpdate.
---

# BillingManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BillingManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-billing-2019-10-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-billing-2019-10-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 100 shown)

- `BillingAccountsList` — `GET /providers/Microsoft.Billing/billingAccounts`: Lists all billing accounts for a user which he has access to.
- `BillingAccountsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}`: Get the billing account by id.
- `BillingAccountsUpdate` — `PATCH /providers/Microsoft.Billing/billingAccounts/{billingAccountName}`: The operation to update a billing account.
- `AgreementsListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/agreements`: Lists all agreements for a billing account.
- `AgreementsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/agreements/{agreementName}`: Get the agreement by name.
- `BillingPermissionsListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingPermissions`: Lists all billing permissions for the caller under a billing account.
- `BillingProfilesListByBillingAccount` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles`: Lists all billing profiles for a user which that user has access to.
- `BillingProfilesGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}`: Get the billing profile by id.
- `BillingProfilesCreate` — `PUT /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}`: The operation to create a BillingProfile.
- `BillingProfilesUpdate` — `PATCH /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}`: The operation to update a billing profile.
- `AvailableBalancesGetByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/availableBalance/default`: The latest available credit balance for a given billingAccountName and billingProfileName.
- `BillingPermissionsListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingPermissions`: Lists all billing permissions the caller has for a billing account.
- `BillingRoleAssignmentsListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleAssignments`: Get the role assignments on the Billing Profile
- `BillingRoleAssignmentsGetByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleAssignments/{billingRoleAssignmentName}`: Get the role assignment for the caller on the Billing Profile
- `BillingRoleAssignmentsDeleteByBillingProfile` — `DELETE /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleAssignments/{billingRoleAssignmentName}`: Delete the role assignment on this Billing Profile
- `BillingRoleDefinitionsListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleDefinitions`: Lists the role definition for a Billing Profile
- `BillingRoleDefinitionsGetByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingRoleDefinitions/{billingRoleDefinitionName}`: Gets the role definition for a role
- `BillingSubscriptionsListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingSubscriptions`: Lists billing subscriptions by billing profile name.
- `BillingRoleAssignmentsAddByBillingProfile` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/createBillingRoleAssignment`: The operation to add a role assignment to a billing profile.
- `CustomersListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers`: Lists customers by billing profile which the current user can work with on-behalf of a partner.
- `PartnerTransfersInitiate` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/initiateTransfer`: Initiates the request to transfer the legacy subscriptions or RIs.
- `PartnerTransfersList` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/transfers`: Lists all transfer's details initiated from given invoice section.
- `PartnerTransfersGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/transfers/{transferName}`: Gets the transfer details for given transfer Id.
- `PartnerTransfersCancel` — `DELETE /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/customers/{customerName}/transfers/{transferName}`: Cancels the transfer for given transfer Id.
- `InstructionsListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/instructions`: Lists the instructions by billing profile id.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-billing-2019-10-01-preview-swagger/`.
