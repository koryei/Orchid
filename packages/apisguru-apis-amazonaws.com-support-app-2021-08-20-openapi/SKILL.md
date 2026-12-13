---
name: apisguru-apis-amazonaws-com-support-app-2021-08-20-openapi
description: Call the AWS Support App API (version 2021-08-20, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-support-app-2021-08-20-openapi. Use when a task mentions AWS Support App or operations such as CreateSlackChannelConfiguration, DeleteAccountAlias, DeleteSlackChannelConfiguration.
---

# AWS Support App

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Support App API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-support-app-2021-08-20-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-support-app-2021-08-20-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://supportapp.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (10)

- `CreateSlackChannelConfiguration` — `POST /control/create-slack-channel-configuration`: Creates a Slack channel configuration for your Amazon Web Services account.
- `DeleteAccountAlias` — `POST /control/delete-account-alias`: Deletes an alias for an Amazon Web Services account ID.
- `DeleteSlackChannelConfiguration` — `POST /control/delete-slack-channel-configuration`: Deletes a Slack channel configuration from your Amazon Web Services account.
- `DeleteSlackWorkspaceConfiguration` — `POST /control/delete-slack-workspace-configuration`: Deletes a Slack workspace configuration from your Amazon Web Services account.
- `GetAccountAlias` — `POST /control/get-account-alias`: Retrieves the alias from an Amazon Web Services account ID.
- `ListSlackChannelConfigurations` — `POST /control/list-slack-channel-configurations`: Lists the Slack channel configurations for an Amazon Web Services account.
- `ListSlackWorkspaceConfigurations` — `POST /control/list-slack-workspace-configurations`: Lists the Slack workspace configurations for an Amazon Web Services account.
- `PutAccountAlias` — `POST /control/put-account-alias`: Creates or updates an individual alias for each Amazon Web Services account ID.
- `RegisterSlackWorkspaceForOrganization` — `POST /control/register-slack-workspace-for-organization`: Registers a Slack workspace for your Amazon Web Services account.
- `UpdateSlackChannelConfiguration` — `POST /control/update-slack-channel-configuration`: Updates the configuration for a Slack channel, such as case update notifications.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-support-app-2021-08-20-openapi/`.
