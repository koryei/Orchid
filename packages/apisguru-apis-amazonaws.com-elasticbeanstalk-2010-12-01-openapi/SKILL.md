---
name: apisguru-apis-amazonaws-com-elasticbeanstalk-2010-12-01-openapi
description: Call the AWS Elastic Beanstalk API (version 2010-12-01, 94 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-elasticbeanstalk-2010-12-01-openapi. Use when a task mentions AWS Elastic Beanstalk or operations such as GETAbortEnvironmentUpdate, POSTAbortEnvironmentUpdate, GETApplyEnvironmentManagedAction.
---

# AWS Elastic Beanstalk

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elastic Beanstalk API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-elasticbeanstalk-2010-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-elasticbeanstalk-2010-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://elasticbeanstalk.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 94 shown)

- `GETAbortEnvironmentUpdate` — `GET /#Action=AbortEnvironmentUpdate`: Cancels in-progress environment configuration update or application version deployment.
- `POSTAbortEnvironmentUpdate` — `POST /#Action=AbortEnvironmentUpdate`: Cancels in-progress environment configuration update or application version deployment.
- `GETApplyEnvironmentManagedAction` — `GET /#Action=ApplyEnvironmentManagedAction`: Applies a scheduled managed action immediately.
- `POSTApplyEnvironmentManagedAction` — `POST /#Action=ApplyEnvironmentManagedAction`: Applies a scheduled managed action immediately.
- `GETAssociateEnvironmentOperationsRole` — `GET /#Action=AssociateEnvironmentOperationsRole`: Add or change the operations role used by an environment.
- `POSTAssociateEnvironmentOperationsRole` — `POST /#Action=AssociateEnvironmentOperationsRole`: Add or change the operations role used by an environment.
- `GETCheckDNSAvailability` — `GET /#Action=CheckDNSAvailability`: Checks if the specified CNAME is available.
- `POSTCheckDNSAvailability` — `POST /#Action=CheckDNSAvailability`: Checks if the specified CNAME is available.
- `GETComposeEnvironments` — `GET /#Action=ComposeEnvironments`: Create or update a group of environments that each run a separate component of a single application.
- `POSTComposeEnvironments` — `POST /#Action=ComposeEnvironments`: Create or update a group of environments that each run a separate component of a single application.
- `GETCreateApplication` — `GET /#Action=CreateApplication`: Creates an application that has one configuration template named default and no application…
- `POSTCreateApplication` — `POST /#Action=CreateApplication`: Creates an application that has one configuration template named default and no application…
- `GETCreateApplicationVersion` — `GET /#Action=CreateApplicationVersion`: Creates an application version for the specified application.
- `POSTCreateApplicationVersion` — `POST /#Action=CreateApplicationVersion`: Creates an application version for the specified application.
- `GETCreateConfigurationTemplate` — `GET /#Action=CreateConfigurationTemplate`: Creates an AWS Elastic Beanstalk configuration template, associated with a specific Elastic…
- `POSTCreateConfigurationTemplate` — `POST /#Action=CreateConfigurationTemplate`: Creates an AWS Elastic Beanstalk configuration template, associated with a specific Elastic…
- `GETCreateEnvironment` — `GET /#Action=CreateEnvironment`: Launches an AWS Elastic Beanstalk environment for the specified application using the specified…
- `POSTCreateEnvironment` — `POST /#Action=CreateEnvironment`: Launches an AWS Elastic Beanstalk environment for the specified application using the specified…
- `GETCreatePlatformVersion` — `GET /#Action=CreatePlatformVersion`: Create a new version of your custom platform.
- `POSTCreatePlatformVersion` — `POST /#Action=CreatePlatformVersion`: Create a new version of your custom platform.
- `GETCreateStorageLocation` — `GET /#Action=CreateStorageLocation`: Creates a bucket in Amazon S3 to store application versions, logs, and other files used by Elastic…
- `POSTCreateStorageLocation` — `POST /#Action=CreateStorageLocation`: Creates a bucket in Amazon S3 to store application versions, logs, and other files used by Elastic…
- `GETDeleteApplication` — `GET /#Action=DeleteApplication`: Deletes the specified application along with all associated versions and configurations.
- `POSTDeleteApplication` — `POST /#Action=DeleteApplication`: Deletes the specified application along with all associated versions and configurations.
- `GETDeleteApplicationVersion` — `GET /#Action=DeleteApplicationVersion`: Deletes the specified version from the specified application.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-elasticbeanstalk-2010-12-01-openapi/`.
