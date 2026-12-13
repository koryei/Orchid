---
name: apisguru-apis-amazonaws-com-events-2015-10-07-openapi
description: Call the Amazon CloudWatch Events API (version 2015-10-07, 51 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-events-2015-10-07-openapi. Use when a task mentions Amazon CloudWatch Events or operations such as ActivateEventSource, CancelReplay, CreateApiDestination.
---

# Amazon CloudWatch Events

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon CloudWatch Events API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-events-2015-10-07-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-events-2015-10-07-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://events.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 51 shown)

- `ActivateEventSource` — `POST /#X-Amz-Target=AWSEvents.ActivateEventSource`: Activates a partner event source that has been deactivated.
- `CancelReplay` — `POST /#X-Amz-Target=AWSEvents.CancelReplay`: Cancels the specified replay.
- `CreateApiDestination` — `POST /#X-Amz-Target=AWSEvents.CreateApiDestination`: Creates an API destination, which is an HTTP invocation endpoint configured as a target for events.
- `CreateArchive` — `POST /#X-Amz-Target=AWSEvents.CreateArchive`: Creates an archive of events with the specified settings.
- `CreateConnection` — `POST /#X-Amz-Target=AWSEvents.CreateConnection`: Creates a connection.
- `CreateEventBus` — `POST /#X-Amz-Target=AWSEvents.CreateEventBus`: Creates a new event bus within your account.
- `CreatePartnerEventSource` — `POST /#X-Amz-Target=AWSEvents.CreatePartnerEventSource`: Called by an SaaS partner to create a partner event source.
- `DeactivateEventSource` — `POST /#X-Amz-Target=AWSEvents.DeactivateEventSource`: You can use this operation to temporarily stop receiving events from the specified partner event…
- `DeauthorizeConnection` — `POST /#X-Amz-Target=AWSEvents.DeauthorizeConnection`: Removes all authorization parameters from the connection.
- `DeleteApiDestination` — `POST /#X-Amz-Target=AWSEvents.DeleteApiDestination`: Deletes the specified API destination.
- `DeleteArchive` — `POST /#X-Amz-Target=AWSEvents.DeleteArchive`: Deletes the specified archive.
- `DeleteConnection` — `POST /#X-Amz-Target=AWSEvents.DeleteConnection`: Deletes a connection.
- `DeleteEventBus` — `POST /#X-Amz-Target=AWSEvents.DeleteEventBus`: Deletes the specified custom event bus or partner event bus.
- `DeletePartnerEventSource` — `POST /#X-Amz-Target=AWSEvents.DeletePartnerEventSource`: This operation is used by SaaS partners to delete a partner event source.
- `DeleteRule` — `POST /#X-Amz-Target=AWSEvents.DeleteRule`: Deletes the specified rule.
- `DescribeApiDestination` — `POST /#X-Amz-Target=AWSEvents.DescribeApiDestination`: Retrieves details about an API destination.
- `DescribeArchive` — `POST /#X-Amz-Target=AWSEvents.DescribeArchive`: Retrieves details about an archive.
- `DescribeConnection` — `POST /#X-Amz-Target=AWSEvents.DescribeConnection`: Retrieves details about a connection.
- `DescribeEventBus` — `POST /#X-Amz-Target=AWSEvents.DescribeEventBus`: Displays details about an event bus in your account.
- `DescribeEventSource` — `POST /#X-Amz-Target=AWSEvents.DescribeEventSource`: This operation lists details about a partner event source that is shared with your account.
- `DescribePartnerEventSource` — `POST /#X-Amz-Target=AWSEvents.DescribePartnerEventSource`: An SaaS partner can use this operation to list details about a partner event source that they have…
- `DescribeReplay` — `POST /#X-Amz-Target=AWSEvents.DescribeReplay`: Retrieves details about a replay.
- `DescribeRule` — `POST /#X-Amz-Target=AWSEvents.DescribeRule`: Describes the specified rule.
- `DisableRule` — `POST /#X-Amz-Target=AWSEvents.DisableRule`: Disables the specified rule.
- `EnableRule` — `POST /#X-Amz-Target=AWSEvents.EnableRule`: Enables the specified rule.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-events-2015-10-07-openapi/`.
