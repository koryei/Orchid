---
name: apisguru-apis-amazonaws-com-appconfig-2019-10-09-openapi
description: Call the Amazon AppConfig API (version 2019-10-09, 43 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-appconfig-2019-10-09-openapi. Use when a task mentions Amazon AppConfig or operations such as ListApplications, CreateApplication, ListConfigurationProfiles.
---

# Amazon AppConfig

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon AppConfig API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-appconfig-2019-10-09-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-appconfig-2019-10-09-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://appconfig.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 43 shown)

- `ListApplications` — `GET /applications`: Lists all applications in your Amazon Web Services account.
- `CreateApplication` — `POST /applications`: Creates an application.
- `ListConfigurationProfiles` — `GET /applications/{ApplicationId}/configurationprofiles`: Lists the configuration profiles for an application.
- `CreateConfigurationProfile` — `POST /applications/{ApplicationId}/configurationprofiles`: Creates a configuration profile, which is information that enables AppConfig to access the…
- `ListDeploymentStrategies` — `GET /deploymentstrategies`: Lists deployment strategies.
- `CreateDeploymentStrategy` — `POST /deploymentstrategies`: Creates a deployment strategy that defines important criteria for rolling out your configuration…
- `ListEnvironments` — `GET /applications/{ApplicationId}/environments`: Lists the environments for an application.
- `CreateEnvironment` — `POST /applications/{ApplicationId}/environments`: Creates an environment.
- `ListExtensions` — `GET /extensions`: Lists all custom and Amazon Web Services authored AppConfig extensions in the account.
- `CreateExtension` — `POST /extensions`: Creates an AppConfig extension.
- `ListExtensionAssociations` — `GET /extensionassociations`: Lists all AppConfig extension associations in the account.
- `CreateExtensionAssociation` — `POST /extensionassociations`: When you create an extension or configure an Amazon Web Services authored extension, you associate…
- `CreateHostedConfigurationVersion` — `POST /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}/hostedconfigurationversions#Content-Type`: Creates a new configuration in the AppConfig hosted configuration store.
- `GetApplication` — `GET /applications/{ApplicationId}`: Retrieves information about an application.
- `DeleteApplication` — `DELETE /applications/{ApplicationId}`: Deletes an application.
- `UpdateApplication` — `PATCH /applications/{ApplicationId}`: Updates an application.
- `GetConfigurationProfile` — `GET /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}`: Retrieves information about a configuration profile.
- `DeleteConfigurationProfile` — `DELETE /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}`: Deletes a configuration profile.
- `UpdateConfigurationProfile` — `PATCH /applications/{ApplicationId}/configurationprofiles/{ConfigurationProfileId}`: Updates a configuration profile.
- `DeleteDeploymentStrategy` — `DELETE /deployementstrategies/{DeploymentStrategyId}`: Deletes a deployment strategy.
- `GetEnvironment` — `GET /applications/{ApplicationId}/environments/{EnvironmentId}`: Retrieves information about an environment.
- `DeleteEnvironment` — `DELETE /applications/{ApplicationId}/environments/{EnvironmentId}`: Deletes an environment.
- `UpdateEnvironment` — `PATCH /applications/{ApplicationId}/environments/{EnvironmentId}`: Updates an environment.
- `GetExtension` — `GET /extensions/{ExtensionIdentifier}`: Returns information about an AppConfig extension.
- `DeleteExtension` — `DELETE /extensions/{ExtensionIdentifier}`: Deletes an AppConfig extension.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-appconfig-2019-10-09-openapi/`.
