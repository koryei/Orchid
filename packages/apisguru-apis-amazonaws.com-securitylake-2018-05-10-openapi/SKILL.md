---
name: apisguru-apis-amazonaws-com-securitylake-2018-05-10-openapi
description: Call the Amazon Security Lake API (version 2018-05-10, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-securitylake-2018-05-10-openapi. Use when a task mentions Amazon Security Lake or operations such as CreateAwsLogSource, CreateCustomLogSource, UpdateDataLake.
---

# Amazon Security Lake

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Security Lake API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-securitylake-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-securitylake-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://securitylake.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 31 shown)

- `CreateAwsLogSource` — `POST /v1/datalake/logsources/aws`: Adds a natively supported Amazon Web Service as an Amazon Security Lake source.
- `CreateCustomLogSource` — `POST /v1/datalake/logsources/custom`: Adds a third-party custom source in Amazon Security Lake, from the Amazon Web Services Region…
- `UpdateDataLake` — `PUT /v1/datalake`: Specifies where to store your security data and for how long.
- `CreateDataLake` — `POST /v1/datalake`: Initializes an Amazon Security Lake instance with the provided (or default) configuration.
- `GetDataLakeExceptionSubscription` — `GET /v1/datalake/exceptions/subscription`: Retrieves the details of exception notifications for the account in Amazon Security Lake.
- `UpdateDataLakeExceptionSubscription` — `PUT /v1/datalake/exceptions/subscription`: Updates the specified notification subscription in Amazon Security Lake for the organization you…
- `CreateDataLakeExceptionSubscription` — `POST /v1/datalake/exceptions/subscription`: Creates the specified notification subscription in Amazon Security Lake for the organization you…
- `DeleteDataLakeExceptionSubscription` — `DELETE /v1/datalake/exceptions/subscription`: Deletes the specified notification subscription in Amazon Security Lake for the organization you…
- `GetDataLakeOrganizationConfiguration` — `GET /v1/datalake/organization/configuration`: Retrieves the configuration that will be automatically set up for accounts added to the…
- `CreateDataLakeOrganizationConfiguration` — `POST /v1/datalake/organization/configuration`: Automatically enables Amazon Security Lake for new member accounts in your organization.
- `ListSubscribers` — `GET /v1/subscribers`: List all subscribers for the specific Amazon Security Lake account ID.
- `CreateSubscriber` — `POST /v1/subscribers`: Creates a subscription permission for accounts that are already enabled in Amazon Security Lake.
- `UpdateSubscriberNotification` — `PUT /v1/subscribers/{subscriberId}/notification`: Updates an existing notification method for the subscription (SQS or HTTPs endpoint) or switches…
- `CreateSubscriberNotification` — `POST /v1/subscribers/{subscriberId}/notification`: Notifies the subscriber when new data is written to the data lake for the sources that the…
- `DeleteSubscriberNotification` — `DELETE /v1/subscribers/{subscriberId}/notification`: Deletes the specified notification subscription in Amazon Security Lake for the organization you…
- `DeleteAwsLogSource` — `POST /v1/datalake/logsources/aws/delete`: Removes a natively supported Amazon Web Service as an Amazon Security Lake source.
- `DeleteCustomLogSource` — `DELETE /v1/datalake/logsources/custom/{sourceName}`: Removes a custom log source from Amazon Security Lake, to stop sending data from the custom source…
- `DeleteDataLake` — `POST /v1/datalake/delete`: When you disable Amazon Security Lake from your account, Security Lake is disabled in all Amazon…
- `DeleteDataLakeOrganizationConfiguration` — `POST /v1/datalake/organization/configuration/delete`: Turns off automatic enablement of Amazon Security Lake for member accounts that are added to an…
- `GetSubscriber` — `GET /v1/subscribers/{subscriberId}`: Retrieves the subscription information for the specified subscription ID.
- `UpdateSubscriber` — `PUT /v1/subscribers/{subscriberId}`: Updates an existing subscription for the given Amazon Security Lake account ID.
- `DeleteSubscriber` — `DELETE /v1/subscribers/{subscriberId}`: Deletes the subscription permission and all notification settings for accounts that are already…
- `RegisterDataLakeDelegatedAdministrator` — `POST /v1/datalake/delegate`: Designates the Amazon Security Lake delegated administrator account for the organization.
- `DeregisterDataLakeDelegatedAdministrator` — `DELETE /v1/datalake/delegate`: Deletes the Amazon Security Lake delegated administrator account for the organization.
- `GetDataLakeSources` — `POST /v1/datalake/sources`: Retrieves a snapshot of the current Region, including whether Amazon Security Lake is enabled for…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-securitylake-2018-05-10-openapi/`.
