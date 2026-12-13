---
name: apisguru-apis-amazonaws-com-fms-2018-01-01-openapi
description: Call the Firewall Management Service API (version 2018-01-01, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-fms-2018-01-01-openapi. Use when a task mentions Firewall Management Service or operations such as AssociateAdminAccount, AssociateThirdPartyFirewall, BatchAssociateResource.
---

# Firewall Management Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Firewall Management Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-fms-2018-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-fms-2018-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://fms.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 42 shown)

- `AssociateAdminAccount` — `POST /#X-Amz-Target=AWSFMS_20180101.AssociateAdminAccount`: Sets a Firewall Manager default administrator account.
- `AssociateThirdPartyFirewall` — `POST /#X-Amz-Target=AWSFMS_20180101.AssociateThirdPartyFirewall`: Sets the Firewall Manager policy administrator as a tenant administrator of a third-party firewall…
- `BatchAssociateResource` — `POST /#X-Amz-Target=AWSFMS_20180101.BatchAssociateResource`: Associate resources to a Firewall Manager resource set.
- `BatchDisassociateResource` — `POST /#X-Amz-Target=AWSFMS_20180101.BatchDisassociateResource`: Disassociates resources from a Firewall Manager resource set.
- `DeleteAppsList` — `POST /#X-Amz-Target=AWSFMS_20180101.DeleteAppsList`: Permanently deletes an Firewall Manager applications list.
- `DeleteNotificationChannel` — `POST /#X-Amz-Target=AWSFMS_20180101.DeleteNotificationChannel`: Deletes an Firewall Manager association with the IAM role and the Amazon Simple Notification…
- `DeletePolicy` — `POST /#X-Amz-Target=AWSFMS_20180101.DeletePolicy`: Permanently deletes an Firewall Manager policy.
- `DeleteProtocolsList` — `POST /#X-Amz-Target=AWSFMS_20180101.DeleteProtocolsList`: Permanently deletes an Firewall Manager protocols list.
- `DeleteResourceSet` — `POST /#X-Amz-Target=AWSFMS_20180101.DeleteResourceSet`: Deletes the specified ResourceSet .
- `DisassociateAdminAccount` — `POST /#X-Amz-Target=AWSFMS_20180101.DisassociateAdminAccount`: Disassociates an Firewall Manager administrator account.
- `DisassociateThirdPartyFirewall` — `POST /#X-Amz-Target=AWSFMS_20180101.DisassociateThirdPartyFirewall`: Disassociates a Firewall Manager policy administrator from a third-party firewall tenant.
- `GetAdminAccount` — `POST /#X-Amz-Target=AWSFMS_20180101.GetAdminAccount`: Returns the Organizations account that is associated with Firewall Manager as the Firewall Manager…
- `GetAdminScope` — `POST /#X-Amz-Target=AWSFMS_20180101.GetAdminScope`: Returns information about the specified account's administrative scope.
- `GetAppsList` — `POST /#X-Amz-Target=AWSFMS_20180101.GetAppsList`: Returns information about the specified Firewall Manager applications list.
- `GetComplianceDetail` — `POST /#X-Amz-Target=AWSFMS_20180101.GetComplianceDetail`: Returns detailed compliance information about the specified member account.
- `GetNotificationChannel` — `POST /#X-Amz-Target=AWSFMS_20180101.GetNotificationChannel`: Information about the Amazon Simple Notification Service (SNS) topic that is used to record…
- `GetPolicy` — `POST /#X-Amz-Target=AWSFMS_20180101.GetPolicy`: Returns information about the specified Firewall Manager policy.
- `GetProtectionStatus` — `POST /#X-Amz-Target=AWSFMS_20180101.GetProtectionStatus`: If you created a Shield Advanced policy, returns policy-level attack summary information in the…
- `GetProtocolsList` — `POST /#X-Amz-Target=AWSFMS_20180101.GetProtocolsList`: Returns information about the specified Firewall Manager protocols list.
- `GetResourceSet` — `POST /#X-Amz-Target=AWSFMS_20180101.GetResourceSet`: Gets information about a specific resource set.
- `GetThirdPartyFirewallAssociationStatus` — `POST /#X-Amz-Target=AWSFMS_20180101.GetThirdPartyFirewallAssociationStatus`: The onboarding status of a Firewall Manager admin account to third-party firewall vendor tenant.
- `GetViolationDetails` — `POST /#X-Amz-Target=AWSFMS_20180101.GetViolationDetails`: Retrieves violations for a resource based on the specified Firewall Manager policy and Amazon Web…
- `ListAdminAccountsForOrganization` — `POST /#X-Amz-Target=AWSFMS_20180101.ListAdminAccountsForOrganization`: Returns a AdminAccounts object that lists the Firewall Manager administrators within the…
- `ListAdminsManagingAccount` — `POST /#X-Amz-Target=AWSFMS_20180101.ListAdminsManagingAccount`: Lists the accounts that are managing the specified Organizations member account.
- `ListAppsLists` — `POST /#X-Amz-Target=AWSFMS_20180101.ListAppsLists`: Returns an array of AppsListDataSummary objects.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-fms-2018-01-01-openapi/`.
