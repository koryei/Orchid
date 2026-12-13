---
name: apisguru-apis-etsi-local-mec010-2-apppkgmgmt-2-1-1-openapi
description: Call the ETSI GS MEC 010-2 - Part 2: Application lifecycle, rules and requirements management API (version 2.1.1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-etsi.local-mec010-2apppkgmgmt-2.1.1-openapi. Use when a task mentions ETSI GS MEC 010-2 - Part 2: Application lifecycle, rules and requirements management or operations such as apppackagesGET, apppackagesPOST, apppackageGET.
---

# ETSI GS MEC 010-2 - Part 2: Application lifecycle, rules and requirements management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ETSI GS MEC 010-2 - Part 2: Application lifecycle, rules and requirements management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-etsi.local-mec010-2_apppkgmgmt-2.1.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-etsi.local-mec010-2_apppkgmgmt-2.1.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://etsi.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `apppackagesGET` — `GET /app_packages`: Queries information relating to on-boarded application packages in the MEO
- `apppackagesPOST` — `POST /app_packages`: Create a resource for on-boarding an application package to a MEO
- `apppackageGET` — `GET /app_packages/{appPkgId}`: Queries the information related to individual application package resources
- `apppackageDELETE` — `DELETE /app_packages/{appPkgId}`: Deletes an individual application package resources
- `apppackagePATCH` — `PATCH /app_packages/{appPkgId}`: Updates the operational state of an individual application package resource
- `appPkgIdGET` — `GET /app_packages/{appPkgId}/appd`: Reads the content of the AppD of on-boarded individual application package resources.
- `appPkgGET` — `GET /app_packages/{appPkgId}/package_content`: Fetch the onboarded application package content identified by appPkgId or appDId.
- `appPkgPUT` — `PUT /app_packages/{appPkgId}/package_content`: Uploads the content of application package.
- `appDGET` — `GET /onboarded_app_packages/{appDId}/appd`: Reads the content of the AppD of on-boarded individual application package resources.
- `appDIdGET` — `GET /onboarded_app_packages/{appDId}/package_content`: Fetch the onboarded application package content identified by appPkgId or appDId.
- `appDIdPUT` — `PUT /onboarded_app_packages/{appDId}/package_content`: Uploads the content of application package.
- `subscriptionsGET` — `GET /subscriptions`: used to retrieve the information of subscriptions to individual application package resource in MEO
- `subscriptionsPOST` — `POST /subscriptions`: Subscribe to notifications about on-boarding an application package
- `individualSubscriptionGET` — `GET /subscriptions/{subscriptionId}`: Used to represent an individual subscription to notifications about application package changes.
- `individualSubscriptionDELETE` — `DELETE /subscriptions/{subscriptionId}`: Deletes the individual subscription to notifications about application package changes in MEO.
- `apppkgnotificationPOST` — `POST /user_defined_notification`: Registers a notification endpoint to notify application package operations

## Verify

Run `bun test` inside `packages/apisguru-apis-etsi.local-mec010-2_apppkgmgmt-2.1.1-openapi/`.
