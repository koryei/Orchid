---
name: apisguru-apis-amazonaws-com-greengrass-2017-06-07-openapi
description: Call the AWS Greengrass API (version 2017-06-07, 92 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-greengrass-2017-06-07-openapi. Use when a task mentions AWS Greengrass or operations such as GetAssociatedRole, AssociateRoleToGroup, DisassociateRoleFromGroup.
---

# AWS Greengrass

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Greengrass API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-greengrass-2017-06-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-greengrass-2017-06-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://greengrass.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 92 shown)

- `GetAssociatedRole` — `GET /greengrass/groups/{GroupId}/role`: Retrieves the role associated with a particular group.
- `AssociateRoleToGroup` — `PUT /greengrass/groups/{GroupId}/role`: Associates a role with a group.
- `DisassociateRoleFromGroup` — `DELETE /greengrass/groups/{GroupId}/role`: Disassociates the role from a group.
- `GetServiceRoleForAccount` — `GET /greengrass/servicerole`: Retrieves the service role that is attached to your account.
- `AssociateServiceRoleToAccount` — `PUT /greengrass/servicerole`: Associates a role with your account.
- `DisassociateServiceRoleFromAccount` — `DELETE /greengrass/servicerole`: Disassociates the service role from your account.
- `ListConnectorDefinitions` — `GET /greengrass/definition/connectors`: Retrieves a list of connector definitions.
- `CreateConnectorDefinition` — `POST /greengrass/definition/connectors`: Creates a connector definition.
- `ListConnectorDefinitionVersions` — `GET /greengrass/definition/connectors/{ConnectorDefinitionId}/versions`: Lists the versions of a connector definition, which are containers for connectors.
- `CreateConnectorDefinitionVersion` — `POST /greengrass/definition/connectors/{ConnectorDefinitionId}/versions`: Creates a version of a connector definition which has already been defined.
- `ListCoreDefinitions` — `GET /greengrass/definition/cores`: Retrieves a list of core definitions.
- `CreateCoreDefinition` — `POST /greengrass/definition/cores`: Creates a core definition.
- `ListCoreDefinitionVersions` — `GET /greengrass/definition/cores/{CoreDefinitionId}/versions`: Lists the versions of a core definition.
- `CreateCoreDefinitionVersion` — `POST /greengrass/definition/cores/{CoreDefinitionId}/versions`: Creates a version of a core definition that has already been defined.
- `ListDeployments` — `GET /greengrass/groups/{GroupId}/deployments`: Returns a history of deployments for the group.
- `CreateDeployment` — `POST /greengrass/groups/{GroupId}/deployments`: Creates a deployment.
- `ListDeviceDefinitions` — `GET /greengrass/definition/devices`: Retrieves a list of device definitions.
- `CreateDeviceDefinition` — `POST /greengrass/definition/devices`: Creates a device definition.
- `ListDeviceDefinitionVersions` — `GET /greengrass/definition/devices/{DeviceDefinitionId}/versions`: Lists the versions of a device definition.
- `CreateDeviceDefinitionVersion` — `POST /greengrass/definition/devices/{DeviceDefinitionId}/versions`: Creates a version of a device definition that has already been defined.
- `ListFunctionDefinitions` — `GET /greengrass/definition/functions`: Retrieves a list of Lambda function definitions.
- `CreateFunctionDefinition` — `POST /greengrass/definition/functions`: Creates a Lambda function definition which contains a list of Lambda functions and their…
- `ListFunctionDefinitionVersions` — `GET /greengrass/definition/functions/{FunctionDefinitionId}/versions`: Lists the versions of a Lambda function definition.
- `CreateFunctionDefinitionVersion` — `POST /greengrass/definition/functions/{FunctionDefinitionId}/versions`: Creates a version of a Lambda function definition that has already been defined.
- `ListGroups` — `GET /greengrass/groups`: Retrieves a list of groups.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-greengrass-2017-06-07-openapi/`.
