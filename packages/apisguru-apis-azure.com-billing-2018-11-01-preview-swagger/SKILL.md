---
name: apisguru-apis-azure-com-billing-2018-11-01-preview-swagger
description: Call the BillingManagementClient API (version 2018-11-01-preview, 85 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-billing-2018-11-01-preview-swagger. Use when a task mentions BillingManagementClient or operations such as BillingAccountsList, BillingAccountsGet, BillingAccountsUpdate.
---

# BillingManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BillingManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-billing-2018-11-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-billing-2018-11-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (25 of 85 shown)

- `BillingAccountsList` — `GET /providers/Microsoft.Billing/billingAccounts`: Lists all billing accounts for which a user has access.
- `BillingAccountsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}`: Get the billing account by id.
- `BillingAccountsUpdate` — `PATCH /providers/Microsoft.Billing/billingAccounts/{billingAccountName}`: The operation to update a billing account.
- `AgreementsListByBillingAccountName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/agreements`: Lists all agreements for a billing account.
- `AgreementsGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/agreements/{agreementName}`: Get the agreement by name.
- `BillingProfilesListByBillingAccountName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles`: Lists all billing profiles for a user which that user has access to.
- `BillingProfilesCreate` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles`: The operation to create a BillingProfile.
- `BillingProfilesGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}`: Get the billing profile by id.
- `BillingProfilesUpdate` — `PUT /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}`: The operation to update a billing profile.
- `AvailableBalancesGetByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/availableBalance/default`: The latest available credit balance for a given billingAccountName and billingProfileName.
- `BillingSubscriptionsListByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/billingSubscriptions`: Lists billing subscriptions by billing profile name.
- `InvoiceSectionsListByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoiceSections`: Lists all invoice sections under a billing profile for which a user has access.
- `InvoicesListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoices`: List of invoices for a billing profile.
- `InvoicesGet` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/invoices/{invoiceName}`: Get the invoice by name.
- `PaymentMethodsListByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/paymentMethods`: Lists the Payment Methods by billing profile Id.
- `PoliciesGetByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/policies/default`: The policy for a given billing account name and billing profile name.
- `PoliciesUpdate` — `PUT /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/policies/default`: The operation to update a policy.
- `BillingPermissionsListByBillingProfile` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/providers/Microsoft.Billing/billingPermissions`: Lists all billingPermissions for the caller has for a billing account.
- `BillingRoleAssignmentsListByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/providers/Microsoft.Billing/billingRoleAssignments`: Get the role assignments on the Billing Profile
- `BillingRoleAssignmentsGetByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/providers/Microsoft.Billing/billingRoleAssignments/{billingRoleAssignmentName}`: Get the role assignment for the caller on the Billing Profile
- `BillingRoleAssignmentsDeleteByBillingProfileName` — `DELETE /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/providers/Microsoft.Billing/billingRoleAssignments/{billingRoleAssignmentName}`: Delete the role assignment on this Billing Profile
- `BillingRoleDefinitionsListByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/providers/Microsoft.Billing/billingRoleDefinitions`: Lists the role definition for a Billing Profile
- `BillingRoleDefinitionsGetByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/providers/Microsoft.Billing/billingRoleDefinitions/{billingRoleDefinitionName}`: Gets the role definition for a role
- `BillingRoleAssignmentsAddByBillingProfileName` — `POST /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/providers/Microsoft.Billing/createBillingRoleAssignment`: The operation to add a role assignment to a billing profile.
- `TransactionsListByBillingProfileName` — `GET /providers/Microsoft.Billing/billingAccounts/{billingAccountName}/billingProfiles/{billingProfileName}/transactions`: Lists the transactions by billing profile name for given start date and end date.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-billing-2018-11-01-preview-swagger/`.
