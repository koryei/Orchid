---
name: apisguru-apis-amazonaws-com-cognito-sync-2014-06-30-openapi
description: Call the Amazon Cognito Sync API (version 2014-06-30, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cognito-sync-2014-06-30-openapi. Use when a task mentions Amazon Cognito Sync or operations such as BulkPublish, DescribeDataset, UpdateRecords.
---

# Amazon Cognito Sync

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Cognito Sync API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cognito-sync-2014-06-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cognito-sync-2014-06-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cognito-sync.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (17)

- `BulkPublish` — `POST /identitypools/{IdentityPoolId}/bulkpublish`: Initiates a bulk publish of all existing datasets for an Identity Pool to the configured stream.
- `DescribeDataset` — `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}`: Gets meta data about a dataset by identity and dataset name.
- `UpdateRecords` — `POST /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}`: Posts updates to records and adds and deletes records for a dataset and user.
- `DeleteDataset` — `DELETE /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}`: Deletes the specific dataset.
- `DescribeIdentityPoolUsage` — `GET /identitypools/{IdentityPoolId}`: Gets usage details (for example, data storage) about a particular identity pool.
- `DescribeIdentityUsage` — `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}`: Gets usage information for an identity, including number of datasets and data usage.
- `GetBulkPublishDetails` — `POST /identitypools/{IdentityPoolId}/getBulkPublishDetails`: Get the status of the last BulkPublish operation for an identity pool.
- `GetCognitoEvents` — `GET /identitypools/{IdentityPoolId}/events`: Gets the events and the corresponding Lambda functions associated with an identity pool.
- `SetCognitoEvents` — `POST /identitypools/{IdentityPoolId}/events`: Sets the AWS Lambda function for a given event type for an identity pool.
- `GetIdentityPoolConfiguration` — `GET /identitypools/{IdentityPoolId}/configuration`: Gets the configuration settings of an identity pool.
- `SetIdentityPoolConfiguration` — `POST /identitypools/{IdentityPoolId}/configuration`: Sets the necessary configuration for push sync.
- `ListDatasets` — `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets`: Lists datasets for an identity.
- `ListIdentityPoolUsage` — `GET /identitypools`: Gets a list of identity pools registered with Cognito.
- `ListRecords` — `GET /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/records`: Gets paginated records, optionally changed after a particular sync count for a dataset and identity.
- `RegisterDevice` — `POST /identitypools/{IdentityPoolId}/identity/{IdentityId}/device`: Registers a device to receive push sync notifications.
- `SubscribeToDataset` — `POST /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}`: Subscribes to receive notifications when a dataset is modified by another device.
- `UnsubscribeFromDataset` — `DELETE /identitypools/{IdentityPoolId}/identities/{IdentityId}/datasets/{DatasetName}/subscriptions/{DeviceId}`: Unsubscribes from receiving notifications when a dataset is modified by another device.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cognito-sync-2014-06-30-openapi/`.
