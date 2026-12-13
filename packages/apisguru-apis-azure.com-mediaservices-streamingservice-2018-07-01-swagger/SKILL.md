---
name: apisguru-apis-azure-com-mediaservices-streamingservice-201-853b8
description: Call the Azure Media Services streaming API (version 2018-07-01, 20 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger. Use it to list, create, update, start, stop, reset or delete Live Events and Live Outputs, and to manage, scale, start or stop Streaming Endpoints in a Media Services account.
---

# Azure Media Services (streaming service)

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task is about the streaming part of Azure Media
Services: Live Events (a live stream you ingest and encode), Live Outputs
(where a running event writes its result) or Streaming Endpoints (the delivery
service players connect to).

Concrete triggers, each one a real operation of this API:

- "List the Live Events in my Media Services account" or "what state is
  `myLiveEvent1` in?" → `liveEventsList`, `liveEventsGet`
- "Create a Live Event with RTMP ingest and start it" → `liveEventsCreate`
  (with `autoStart: true`), then `liveEventsStart`
- "Change the description or encoding of a Live Event" → `liveEventsUpdate`
- "Stop the Live Event and remove its outputs" → `liveEventsStop` with
  `{ removeOutputsOnStop: true }`
- "Reset the event after it failed" → `liveEventsReset`
- "Delete the Live Event" → `liveEventsDelete`
- "Add a Live Output to the event" or "list / get / delete the outputs of
  `myLiveEvent1`" → `liveOutputsCreate`, `liveOutputsList`, `liveOutputsGet`,
  `liveOutputsDelete`
- "List my Streaming Endpoints" or "what is the host name of `default`?" →
  `streamingEndpointsList`, `streamingEndpointsGet`
- "Create a Streaming Endpoint and start it" → `streamingEndpointsCreate`
  (with `autoStart: true`), then `streamingEndpointsStart`
- "Update the CDN settings on an endpoint" → `streamingEndpointsUpdate`
- "Add scale units to an endpoint" → `streamingEndpointsScale` with
  `{ scaleUnit: n }`
- "Stop or delete an endpoint to save cost" → `streamingEndpointsStop`,
  `streamingEndpointsDelete`

Do not use it for other Azure services, or for Media Services resources outside
this document, such as assets, transforms or streaming locators. This API
covers only Live Events, Live Outputs and Streaming Endpoints.

## How to use it

1. SDK: the client lives in
   `packages/apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger/src/client.ts`.
   Create it with `new OrchidClient({ accessToken })` or `createClient(...)`.
   `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. Scope: every method takes `{ subscriptionId, resourceGroupName,
   accountName }`, plus the resource name (`liveEventName`, `liveOutputName`
   or `streamingEndpointName`) when the operation addresses one resource.
3. MCP: the tools live in
   `packages/apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation with a strict input schema, and
   `callTool(name, input)` on `MCP_SERVER` runs one.
4. Base URL: `https://management.azure.com`. The `api-version` query parameter
   is sent on every call and defaults to `2018-07-01`.
5. Authentication: OAuth 2.0 (`azure_auth`, Azure Active Directory). Pass a
   bearer token as `accessToken`; the client sends it as
   `Authorization: Bearer <token>`.

## Operations (20)

All paths start with
`/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}`;
only the rest is shown.

- `LiveEvents_List` — `GET /liveEvents`: list the Live Events
- `LiveEvents_Get` — `GET /liveEvents/{liveEventName}`: get one Live Event
- `LiveEvents_Create` — `PUT /liveEvents/{liveEventName}`: create a Live Event
- `LiveEvents_Update` — `PATCH /liveEvents/{liveEventName}`: update a Live Event
- `LiveEvents_Delete` — `DELETE /liveEvents/{liveEventName}`: delete a Live Event
- `LiveEvents_Start` — `POST /liveEvents/{liveEventName}/start`: start a Live Event
- `LiveEvents_Stop` — `POST /liveEvents/{liveEventName}/stop`: stop a Live Event
- `LiveEvents_Reset` — `POST /liveEvents/{liveEventName}/reset`: reset a Live Event
- `LiveOutputs_List` — `GET /liveEvents/{liveEventName}/liveOutputs`: list the Live Outputs
- `LiveOutputs_Get` — `GET /liveEvents/{liveEventName}/liveOutputs/{liveOutputName}`: get one Live Output
- `LiveOutputs_Create` — `PUT /liveEvents/{liveEventName}/liveOutputs/{liveOutputName}`: create a Live Output
- `LiveOutputs_Delete` — `DELETE /liveEvents/{liveEventName}/liveOutputs/{liveOutputName}`: delete a Live Output
- `StreamingEndpoints_List` — `GET /streamingEndpoints`: list the Streaming Endpoints
- `StreamingEndpoints_Get` — `GET /streamingEndpoints/{streamingEndpointName}`: get one endpoint
- `StreamingEndpoints_Create` — `PUT /streamingEndpoints/{streamingEndpointName}`: create an endpoint
- `StreamingEndpoints_Update` — `PATCH /streamingEndpoints/{streamingEndpointName}`: update an endpoint
- `StreamingEndpoints_Delete` — `DELETE /streamingEndpoints/{streamingEndpointName}`: delete an endpoint
- `StreamingEndpoints_Scale` — `POST /streamingEndpoints/{streamingEndpointName}/scale`: change scale units
- `StreamingEndpoints_Start` — `POST /streamingEndpoints/{streamingEndpointName}/start`: start an endpoint
- `StreamingEndpoints_Stop` — `POST /streamingEndpoints/{streamingEndpointName}/stop`: stop an endpoint

## Notes

- Long-running operations (create, update, delete, start, stop, scale) may
  answer `202 Accepted`. The client resolves once that answer arrives; it does
  not poll the operation.
- Failures throw `ApiError` with `status` and `body`. The MCP tools return them
  as `isError: true` text instead.

## Verify

Run `bun test` inside
`packages/apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger/`.
