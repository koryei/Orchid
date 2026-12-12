---
name: apisguru-apis-azure-com-intune-2015-01-14-privatepreview-swagger
description: Call the IntuneResourceManagementClient API (version 2015-01-14-privatepreview, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-intune-2015-01-14-privatepreview-swagger. Use when a task mentions IntuneResourceManagementClient or operations such as GetLocations, GetLocationByHostName, AndroidGetAppForMAMPolicy.
---

# IntuneResourceManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IntuneResourceManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-intune-2015-01-14-privatepreview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-intune-2015-01-14-privatepreview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 33 shown)

- `GetLocations` — `GET /providers/Microsoft.Intune/locations`: Returns location for user tenant.
- `GetLocationByHostName` — `GET /providers/Microsoft.Intune/locations/hostName`: Returns location for given tenant.
- `AndroidGetAppForMAMPolicy` — `GET /providers/Microsoft.Intune/locations/{hostName}/AndroidPolicies/{policyName}/apps`: Get apps for an AndroidMAMPolicy.
- `AndroidGetMAMPolicies` — `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies`: Returns Intune Android policies.
- `AndroidGetMAMPolicyByName` — `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`: Returns AndroidMAMPolicy with given name.
- `AndroidCreateOrUpdateMAMPolicy` — `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`: Creates or updates AndroidMAMPolicy.
- `AndroidDeleteMAMPolicy` — `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`: Delete Android Policy
- `AndroidPatchMAMPolicy` — `PATCH /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}`: Patch AndroidMAMPolicy.
- `AndroidAddAppForMAMPolicy` — `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}`: Add app to an AndroidMAMPolicy.
- `AndroidDeleteAppForMAMPolicy` — `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/apps/{appName}`: Delete App for Android Policy
- `AndroidGetGroupsForMAMPolicy` — `GET /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups`: Returns groups for a given AndroidMAMPolicy.
- `AndroidAddGroupForMAMPolicy` — `PUT /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}`: Add group to an AndroidMAMPolicy.
- `AndroidDeleteGroupForMAMPolicy` — `DELETE /providers/Microsoft.Intune/locations/{hostName}/androidPolicies/{policyName}/groups/{groupId}`: Delete Group for Android Policy
- `GetApps` — `GET /providers/Microsoft.Intune/locations/{hostName}/apps`: Returns Intune Manageable apps.
- `GetMAMFlaggedUsers` — `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers`: Returns Intune flagged user collection
- `GetMAMFlaggedUserByName` — `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}`: Returns Intune flagged user details
- `GetMAMUserFlaggedEnrolledApps` — `GET /providers/Microsoft.Intune/locations/{hostName}/flaggedUsers/{userName}/flaggedEnrolledApps`: Returns Intune flagged enrolled app collection for the User
- `IosGetMAMPolicies` — `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies`: Returns Intune iOSPolicies.
- `IosGetMAMPolicyByName` — `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`: Returns Intune iOS policies.
- `IosCreateOrUpdateMAMPolicy` — `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`: Creates or updates iOSMAMPolicy.
- `IosDeleteMAMPolicy` — `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`: Delete Ios Policy
- `IosPatchMAMPolicy` — `PATCH /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}`: patch an iOSMAMPolicy.
- `IosGetAppForMAMPolicy` — `GET /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps`: Get apps for an iOSMAMPolicy.
- `IosAddAppForMAMPolicy` — `PUT /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}`: Add app to an iOSMAMPolicy.
- `IosDeleteAppForMAMPolicy` — `DELETE /providers/Microsoft.Intune/locations/{hostName}/iosPolicies/{policyName}/apps/{appName}`: Delete App for Ios Policy

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-intune-2015-01-14-privatepreview-swagger/`.
