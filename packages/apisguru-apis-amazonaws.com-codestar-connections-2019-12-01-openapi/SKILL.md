---
name: apisguru-apis-amazonaws-com-codestar-connections-2019-12-0-55717
description: Call the AWS CodeStar connections API (version 2019-12-01, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-codestar-connections-2019-12-01-openapi. Use when a task mentions AWS CodeStar connections or operations such as CreateConnection, CreateHost, DeleteConnection.
---

# AWS CodeStar connections

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CodeStar connections API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-codestar-connections-2019-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-codestar-connections-2019-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://codestar-connections.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (12)

- `CreateConnection` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.CreateConnection`: Creates a connection that can then be given to other Amazon Web Services services like…
- `CreateHost` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.CreateHost`: Creates a resource that represents the infrastructure where a third-party provider is installed.
- `DeleteConnection` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.DeleteConnection`: The connection to be deleted.
- `DeleteHost` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.DeleteHost`: The host to be deleted.
- `GetConnection` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.GetConnection`: Returns the connection ARN and details such as status, owner, and provider type.
- `GetHost` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.GetHost`: Returns the host ARN and details such as status, provider type, endpoint, and, if applicable, the…
- `ListConnections` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.ListConnections`: Lists the connections associated with your account.
- `ListHosts` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.ListHosts`: Lists the hosts associated with your account.
- `ListTagsForResource` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.ListTagsForResource`: Gets the set of key-value pairs (metadata) that are used to manage the resource.
- `TagResource` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.TagResource`: Adds to or modifies the tags of the given resource.
- `UntagResource` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.UntagResource`: Removes tags from an Amazon Web Services resource.
- `UpdateHost` — `POST /#X-Amz-Target=com.amazonaws.codestar.connections.CodeStar_connections_20191201.UpdateHost`: Updates a specified host with the provided configurations.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-codestar-connections-2019-12-01-openapi/`.
