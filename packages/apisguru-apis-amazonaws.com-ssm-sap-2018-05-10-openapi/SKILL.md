---
name: apisguru-apis-amazonaws-com-ssm-sap-2018-05-10-openapi
description: Call the AWS Systems Manager for SAP API (version 2018-05-10, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ssm-sap-2018-05-10-openapi. Use when a task mentions AWS Systems Manager for SAP or operations such as DeleteResourcePermission, DeregisterApplication, GetApplication.
---

# AWS Systems Manager for SAP

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Systems Manager for SAP API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ssm-sap-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ssm-sap-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ssm-sap.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (18)

- `DeleteResourcePermission` — `POST /delete-resource-permission`: Removes permissions associated with the target database.
- `DeregisterApplication` — `POST /deregister-application`: Deregister an SAP application with AWS Systems Manager for SAP.
- `GetApplication` — `POST /get-application`: Gets an application registered with AWS Systems Manager for SAP.
- `GetComponent` — `POST /get-component`: Gets the component of an application registered with AWS Systems Manager for SAP.
- `GetDatabase` — `POST /get-database`: Gets the SAP HANA database of an application registered with AWS Systems Manager for SAP.
- `GetOperation` — `POST /get-operation`: Gets the details of an operation by specifying the operation ID.
- `GetResourcePermission` — `POST /get-resource-permission`: Gets permissions associated with the target database.
- `ListApplications` — `POST /list-applications`: Lists all the applications registered with AWS Systems Manager for SAP.
- `ListComponents` — `POST /list-components`: Lists all the components registered with AWS Systems Manager for SAP.
- `ListDatabases` — `POST /list-databases`: Lists the SAP HANA databases of an application registered with AWS Systems Manager for SAP.
- `ListOperations` — `POST /list-operations`: Lists the operations performed by AWS Systems Manager for SAP.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists all tags on an SAP HANA application and/or database registered with AWS Systems Manager for…
- `TagResource` — `POST /tags/{resourceArn}`: Creates tag for a resource by specifying the ARN.
- `PutResourcePermission` — `POST /put-resource-permission`: Adds permissions to the target database.
- `RegisterApplication` — `POST /register-application`: Register an SAP application with AWS Systems Manager for SAP.
- `StartApplicationRefresh` — `POST /start-application-refresh`: Refreshes a registered application.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Delete the tags for a resource.
- `UpdateApplicationSettings` — `POST /update-application-settings`: Updates the settings of an application registered with AWS Systems Manager for SAP.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ssm-sap-2018-05-10-openapi/`.
