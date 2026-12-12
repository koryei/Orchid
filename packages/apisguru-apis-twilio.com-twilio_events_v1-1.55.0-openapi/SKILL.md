---
name: apisguru-apis-twilio-com-twilio-events-v1-1-55-0-openapi
description: Call the Twilio - Events API (version 1.55.0, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioeventsv1-1.55.0-openapi. Use when a task mentions Twilio - Events or operations such as FetchSchema, ListSchemaVersion, FetchSchemaVersion.
---

# Twilio - Events

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Events API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_events_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_events_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://events.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (22)

- `FetchSchema` — `GET /v1/Schemas/{Id}`: Fetch a specific schema with its nested versions.
- `ListSchemaVersion` — `GET /v1/Schemas/{Id}/Versions`: Retrieve a paginated list of versions of the schema.
- `FetchSchemaVersion` — `GET /v1/Schemas/{Id}/Versions/{SchemaVersion}`: Fetch a specific schema and version.
- `ListSink` — `GET /v1/Sinks`: Retrieve a paginated list of Sinks belonging to the account used to make the request.
- `CreateSink` — `POST /v1/Sinks`: Create a new Sink
- `FetchSink` — `GET /v1/Sinks/{Sid}`: Fetch a specific Sink.
- `UpdateSink` — `POST /v1/Sinks/{Sid}`: Update a specific Sink
- `DeleteSink` — `DELETE /v1/Sinks/{Sid}`: Delete a specific Sink.
- `CreateSinkTest` — `POST /v1/Sinks/{Sid}/Test`: Create a new Sink Test Event for the given Sink.
- `CreateSinkValidate` — `POST /v1/Sinks/{Sid}/Validate`: Validate that a test event for a Sink was received.
- `ListSubscription` — `GET /v1/Subscriptions`: Retrieve a paginated list of Subscriptions belonging to the account used to make the request.
- `CreateSubscription` — `POST /v1/Subscriptions`: Create a new Subscription.
- `FetchSubscription` — `GET /v1/Subscriptions/{Sid}`: Fetch a specific Subscription.
- `UpdateSubscription` — `POST /v1/Subscriptions/{Sid}`: Update a Subscription.
- `DeleteSubscription` — `DELETE /v1/Subscriptions/{Sid}`: Delete a specific Subscription.
- `ListSubscribedEvent` — `GET /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents`: Retrieve a list of all Subscribed Event types for a Subscription.
- `CreateSubscribedEvent` — `POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents`: Add an event type to a Subscription.
- `FetchSubscribedEvent` — `GET /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}`: Read an Event for a Subscription.
- `UpdateSubscribedEvent` — `POST /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}`: Update an Event for a Subscription.
- `DeleteSubscribedEvent` — `DELETE /v1/Subscriptions/{SubscriptionSid}/SubscribedEvents/{Type}`: Remove an event type from a Subscription.
- `ListEventType` — `GET /v1/Types`: Retrieve a paginated list of all the available Event Types.
- `FetchEventType` — `GET /v1/Types/{Type}`: Fetch a specific Event Type.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_events_v1-1.55.0-openapi/`.
