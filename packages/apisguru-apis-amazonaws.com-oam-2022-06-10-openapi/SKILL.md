---
name: apisguru-apis-amazonaws-com-oam-2022-06-10-openapi
description: Call the CloudWatch Observability Access Manager API (version 2022-06-10, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-oam-2022-06-10-openapi. Use when a task mentions CloudWatch Observability Access Manager or operations such as CreateLink, CreateSink, DeleteLink.
---

# CloudWatch Observability Access Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the CloudWatch Observability Access Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-oam-2022-06-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-oam-2022-06-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://oam.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (15)

- `CreateLink` — `POST /CreateLink`: Creates a link between a source account and a sink that you have created in a monitoring account.
- `CreateSink` — `POST /CreateSink`: Use this to create a sink in the current account, so that it can be used as a monitoring account…
- `DeleteLink` — `POST /DeleteLink`: Deletes a link between a monitoring account sink and a source account.
- `DeleteSink` — `POST /DeleteSink`: Deletes a sink.
- `GetLink` — `POST /GetLink`: Returns complete information about one link.
- `GetSink` — `POST /GetSink`: Returns complete information about one monitoring account sink.
- `GetSinkPolicy` — `POST /GetSinkPolicy`: Returns the current sink policy attached to this sink.
- `ListAttachedLinks` — `POST /ListAttachedLinks`: Returns a list of source account links that are linked to this monitoring account sink.
- `ListLinks` — `POST /ListLinks`: Use this operation in a source account to return a list of links to monitoring account sinks that…
- `ListSinks` — `POST /ListSinks`: Use this operation in a monitoring account to return the list of sinks created in that account.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Displays the tags associated with a resource.
- `TagResource` — `PUT /tags/{ResourceArn}`: Assigns one or more tags (key-value pairs) to the specified resource.
- `PutSinkPolicy` — `POST /PutSinkPolicy`: Creates or updates the resource policy that grants permissions to source accounts to link to the…
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes one or more tags from the specified resource.
- `UpdateLink` — `POST /UpdateLink`: Use this operation to change what types of data are shared from a source account to its linked…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-oam-2022-06-10-openapi/`.
