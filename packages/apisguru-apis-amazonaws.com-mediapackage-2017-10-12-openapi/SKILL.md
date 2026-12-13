---
name: apisguru-apis-amazonaws-com-mediapackage-2017-10-12-openapi
description: Call the AWS Elemental MediaPackage API (version 2017-10-12, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mediapackage-2017-10-12-openapi. Use when a task mentions AWS Elemental MediaPackage or operations such as ConfigureLogs, ListChannels, CreateChannel.
---

# AWS Elemental MediaPackage

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elemental MediaPackage API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mediapackage-2017-10-12-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mediapackage-2017-10-12-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mediapackage.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `ConfigureLogs` — `PUT /channels/{id}/configure_logs`: Changes the Channel's properities to configure log subscription
- `ListChannels` — `GET /channels`: Returns a collection of Channels.
- `CreateChannel` — `POST /channels`: Creates a new Channel.
- `ListHarvestJobs` — `GET /harvest_jobs`: Returns a collection of HarvestJob records.
- `CreateHarvestJob` — `POST /harvest_jobs`: Creates a new HarvestJob record.
- `ListOriginEndpoints` — `GET /origin_endpoints`: Returns a collection of OriginEndpoint records.
- `CreateOriginEndpoint` — `POST /origin_endpoints`: Creates a new OriginEndpoint record.
- `DescribeChannel` — `GET /channels/{id}`: Gets details about a Channel.
- `UpdateChannel` — `PUT /channels/{id}`: Updates an existing Channel.
- `DeleteChannel` — `DELETE /channels/{id}`: Deletes an existing Channel.
- `DescribeOriginEndpoint` — `GET /origin_endpoints/{id}`: Gets details about an existing OriginEndpoint.
- `UpdateOriginEndpoint` — `PUT /origin_endpoints/{id}`: Updates an existing OriginEndpoint.
- `DeleteOriginEndpoint` — `DELETE /origin_endpoints/{id}`: Deletes an existing OriginEndpoint.
- `DescribeHarvestJob` — `GET /harvest_jobs/{id}`: Gets details about an existing HarvestJob.
- `ListTagsForResource` — `GET /tags/{resource-arn}`
- `TagResource` — `POST /tags/{resource-arn}`
- `RotateChannelCredentials` — `PUT /channels/{id}/credentials`: Changes the Channel's first IngestEndpoint's username and password.
- `RotateIngestEndpointCredentials` — `PUT /channels/{id}/ingest_endpoints/{ingest_endpoint_id}/credentials`: Rotate the IngestEndpoint's username and password, as specified by the IngestEndpoint's id.
- `UntagResource` — `DELETE /tags/{resource-arn}#tagKeys`

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mediapackage-2017-10-12-openapi/`.
