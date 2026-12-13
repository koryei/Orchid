---
name: apisguru-apis-amazonaws-com-medialive-2017-10-14-openapi
description: Call the AWS Elemental MediaLive API (version 2017-10-14, 62 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-medialive-2017-10-14-openapi. Use when a task mentions AWS Elemental MediaLive or operations such as AcceptInputDeviceTransfer, BatchDelete, BatchStart.
---

# AWS Elemental MediaLive

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Elemental MediaLive API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-medialive-2017-10-14-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-medialive-2017-10-14-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://medialive.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 62 shown)

- `AcceptInputDeviceTransfer` — `POST /prod/inputDevices/{inputDeviceId}/accept`: Accept an incoming input device transfer.
- `BatchDelete` — `POST /prod/batch/delete`: Starts delete of resources.
- `BatchStart` — `POST /prod/batch/start`: Starts existing resources
- `BatchStop` — `POST /prod/batch/stop`: Stops running resources
- `DescribeSchedule` — `GET /prod/channels/{channelId}/schedule`: Get a channel schedule
- `BatchUpdateSchedule` — `PUT /prod/channels/{channelId}/schedule`: Update a channel schedule
- `DeleteSchedule` — `DELETE /prod/channels/{channelId}/schedule`: Delete all schedule actions on a channel.
- `CancelInputDeviceTransfer` — `POST /prod/inputDevices/{inputDeviceId}/cancel`: Cancel an input device transfer that you have requested.
- `ClaimDevice` — `POST /prod/claimDevice`: Send a request to claim an AWS Elemental device that you have purchased from a third-party vendor.
- `ListChannels` — `GET /prod/channels`: Produces list of channels that have been created
- `CreateChannel` — `POST /prod/channels`: Creates a new channel
- `ListInputs` — `GET /prod/inputs`: Produces list of inputs that have been created
- `CreateInput` — `POST /prod/inputs`: Create an input
- `ListInputSecurityGroups` — `GET /prod/inputSecurityGroups`: Produces a list of Input Security Groups for an account
- `CreateInputSecurityGroup` — `POST /prod/inputSecurityGroups`: Creates a Input Security Group
- `ListMultiplexes` — `GET /prod/multiplexes`: Retrieve a list of the existing multiplexes.
- `CreateMultiplex` — `POST /prod/multiplexes`: Create a new multiplex.
- `ListMultiplexPrograms` — `GET /prod/multiplexes/{multiplexId}/programs`: List the programs that currently exist for a specific multiplex.
- `CreateMultiplexProgram` — `POST /prod/multiplexes/{multiplexId}/programs`: Create a new program in the multiplex.
- `CreatePartnerInput` — `POST /prod/inputs/{inputId}/partners`: Create a partner input
- `ListTagsForResource` — `GET /prod/tags/{resource-arn}`: Produces list of tags that have been created for a resource
- `CreateTags` — `POST /prod/tags/{resource-arn}`: Create tags for a resource
- `DescribeChannel` — `GET /prod/channels/{channelId}`: Gets details about a channel
- `UpdateChannel` — `PUT /prod/channels/{channelId}`: Updates a channel.
- `DeleteChannel` — `DELETE /prod/channels/{channelId}`: Starts deletion of channel.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-medialive-2017-10-14-openapi/`.
