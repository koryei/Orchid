---
name: apisguru-apis-amazonaws-com-chime-sdk-identity-2021-04-20-0c4a3
description: Call the Amazon Chime SDK Identity API (version 2021-04-20, 30 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-chime-sdk-identity-2021-04-20-openapi. Use when a task mentions Amazon Chime SDK Identity or operations such as ListAppInstances, CreateAppInstance, ListAppInstanceAdmins.
---

# Amazon Chime SDK Identity

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Chime SDK Identity API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-chime-sdk-identity-2021-04-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-chime-sdk-identity-2021-04-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://identity-chime.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 30 shown)

- `ListAppInstances` — `GET /app-instances`: Lists all Amazon Chime AppInstance s created under a single AWS account.
- `CreateAppInstance` — `POST /app-instances`: Creates an Amazon Chime SDK messaging AppInstance under an AWS account.
- `ListAppInstanceAdmins` — `GET /app-instances/{appInstanceArn}/admins`: Returns a list of the administrators in the AppInstance .
- `CreateAppInstanceAdmin` — `POST /app-instances/{appInstanceArn}/admins`: Promotes an AppInstanceUser or AppInstanceBot to an AppInstanceAdmin .
- `CreateAppInstanceBot` — `POST /app-instance-bots`: Creates a bot under an Amazon Chime AppInstance .
- `CreateAppInstanceUser` — `POST /app-instance-users`: Creates a user under an Amazon Chime AppInstance .
- `DescribeAppInstance` — `GET /app-instances/{appInstanceArn}`: Returns the full details of an AppInstance .
- `UpdateAppInstance` — `PUT /app-instances/{appInstanceArn}`: Updates AppInstance metadata.
- `DeleteAppInstance` — `DELETE /app-instances/{appInstanceArn}`: Deletes an AppInstance and all associated data asynchronously.
- `DescribeAppInstanceAdmin` — `GET /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}`: Returns the full details of an AppInstanceAdmin .
- `DeleteAppInstanceAdmin` — `DELETE /app-instances/{appInstanceArn}/admins/{appInstanceAdminArn}`: Demotes an AppInstanceAdmin to an AppInstanceUser or AppInstanceBot .
- `DescribeAppInstanceBot` — `GET /app-instance-bots/{appInstanceBotArn}`: The AppInstanceBot's information.
- `UpdateAppInstanceBot` — `PUT /app-instance-bots/{appInstanceBotArn}`: Updates the name and metadata of an AppInstanceBot .
- `DeleteAppInstanceBot` — `DELETE /app-instance-bots/{appInstanceBotArn}`: Deletes an AppInstanceBot .
- `DescribeAppInstanceUser` — `GET /app-instance-users/{appInstanceUserArn}`: Returns the full details of an AppInstanceUser .
- `UpdateAppInstanceUser` — `PUT /app-instance-users/{appInstanceUserArn}`: Updates the details of an AppInstanceUser .
- `DeleteAppInstanceUser` — `DELETE /app-instance-users/{appInstanceUserArn}`: Deletes an AppInstanceUser .
- `DescribeAppInstanceUserEndpoint` — `GET /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}`: Returns the full details of an AppInstanceUserEndpoint .
- `UpdateAppInstanceUserEndpoint` — `PUT /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}`: Updates the details of an AppInstanceUserEndpoint .
- `DeregisterAppInstanceUserEndpoint` — `DELETE /app-instance-users/{appInstanceUserArn}/endpoints/{endpointId}`: Deregisters an AppInstanceUserEndpoint .
- `GetAppInstanceRetentionSettings` — `GET /app-instances/{appInstanceArn}/retention-settings`: Gets the retention settings for an AppInstance .
- `PutAppInstanceRetentionSettings` — `PUT /app-instances/{appInstanceArn}/retention-settings`: Sets the amount of time in days that a given AppInstance retains data.
- `ListAppInstanceBots` — `GET /app-instance-bots#app-instance-arn`: Lists all AppInstanceBots created under a single AppInstance .
- `ListAppInstanceUserEndpoints` — `GET /app-instance-users/{appInstanceUserArn}/endpoints`: Lists all the AppInstanceUserEndpoints created under a single AppInstanceUser .
- `RegisterAppInstanceUserEndpoint` — `POST /app-instance-users/{appInstanceUserArn}/endpoints`: Registers an endpoint under an Amazon Chime AppInstanceUser .

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-chime-sdk-identity-2021-04-20-openapi/`.
