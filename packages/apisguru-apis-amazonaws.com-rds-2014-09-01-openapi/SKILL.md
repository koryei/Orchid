---
name: apisguru-apis-amazonaws-com-rds-2014-09-01-openapi
description: Call the Amazon Relational Database Service API (version 2014-09-01, 108 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rds-2014-09-01-openapi. Use when a task mentions Amazon Relational Database Service or operations such as GETAddSourceIdentifierToSubscription, POSTAddSourceIdentifierToSubscription, GETAddTagsToResource.
---

# Amazon Relational Database Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Relational Database Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-rds-2014-09-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-rds-2014-09-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rds.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 108 shown)

- `GETAddSourceIdentifierToSubscription` — `GET /#Action=AddSourceIdentifierToSubscription`
- `POSTAddSourceIdentifierToSubscription` — `POST /#Action=AddSourceIdentifierToSubscription`
- `GETAddTagsToResource` — `GET /#Action=AddTagsToResource`
- `POSTAddTagsToResource` — `POST /#Action=AddTagsToResource`
- `GETAuthorizeDBSecurityGroupIngress` — `GET /#Action=AuthorizeDBSecurityGroupIngress`
- `POSTAuthorizeDBSecurityGroupIngress` — `POST /#Action=AuthorizeDBSecurityGroupIngress`
- `GETCopyDBParameterGroup` — `GET /#Action=CopyDBParameterGroup`
- `POSTCopyDBParameterGroup` — `POST /#Action=CopyDBParameterGroup`
- `GETCopyDBSnapshot` — `GET /#Action=CopyDBSnapshot`
- `POSTCopyDBSnapshot` — `POST /#Action=CopyDBSnapshot`
- `GETCopyOptionGroup` — `GET /#Action=CopyOptionGroup`
- `POSTCopyOptionGroup` — `POST /#Action=CopyOptionGroup`
- `GETCreateDBInstance` — `GET /#Action=CreateDBInstance`
- `POSTCreateDBInstance` — `POST /#Action=CreateDBInstance`
- `GETCreateDBInstanceReadReplica` — `GET /#Action=CreateDBInstanceReadReplica`
- `POSTCreateDBInstanceReadReplica` — `POST /#Action=CreateDBInstanceReadReplica`
- `GETCreateDBParameterGroup` — `GET /#Action=CreateDBParameterGroup`
- `POSTCreateDBParameterGroup` — `POST /#Action=CreateDBParameterGroup`
- `GETCreateDBSecurityGroup` — `GET /#Action=CreateDBSecurityGroup`
- `POSTCreateDBSecurityGroup` — `POST /#Action=CreateDBSecurityGroup`
- `GETCreateDBSnapshot` — `GET /#Action=CreateDBSnapshot`
- `POSTCreateDBSnapshot` — `POST /#Action=CreateDBSnapshot`
- `GETCreateDBSubnetGroup` — `GET /#Action=CreateDBSubnetGroup`
- `POSTCreateDBSubnetGroup` — `POST /#Action=CreateDBSubnetGroup`
- `GETCreateEventSubscription` — `GET /#Action=CreateEventSubscription`

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rds-2014-09-01-openapi/`.
