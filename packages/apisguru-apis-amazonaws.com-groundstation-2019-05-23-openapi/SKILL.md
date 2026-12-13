---
name: apisguru-apis-amazonaws-com-groundstation-2019-05-23-openapi
description: Call the AWS Ground Station API (version 2019-05-23, 33 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-groundstation-2019-05-23-openapi. Use when a task mentions AWS Ground Station or operations such as DescribeContact, CancelContact, ListConfigs.
---

# AWS Ground Station

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Ground Station API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-groundstation-2019-05-23-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-groundstation-2019-05-23-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://groundstation.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 33 shown)

- `DescribeContact` — `GET /contact/{contactId}`: Describes an existing contact.
- `CancelContact` — `DELETE /contact/{contactId}`: Cancels a contact with a specified contact ID.
- `ListConfigs` — `GET /config`: Returns a list of Config objects.
- `CreateConfig` — `POST /config`: Creates a Config with the specified configData parameters.
- `ListDataflowEndpointGroups` — `GET /dataflowEndpointGroup`: Returns a list of DataflowEndpoint groups.
- `CreateDataflowEndpointGroup` — `POST /dataflowEndpointGroup`: Creates a DataflowEndpoint group containing the specified list of DataflowEndpoint objects.
- `CreateEphemeris` — `POST /ephemeris`: Creates an Ephemeris with the specified EphemerisData .
- `ListMissionProfiles` — `GET /missionprofile`: Returns a list of mission profiles.
- `CreateMissionProfile` — `POST /missionprofile`: Creates a mission profile.
- `GetConfig` — `GET /config/{configType}/{configId}`: Returns Config information.
- `UpdateConfig` — `PUT /config/{configType}/{configId}`: Updates the Config used when scheduling contacts.
- `DeleteConfig` — `DELETE /config/{configType}/{configId}`: Deletes a Config .
- `GetDataflowEndpointGroup` — `GET /dataflowEndpointGroup/{dataflowEndpointGroupId}`: Returns the dataflow endpoint group.
- `DeleteDataflowEndpointGroup` — `DELETE /dataflowEndpointGroup/{dataflowEndpointGroupId}`: Deletes a dataflow endpoint group.
- `DescribeEphemeris` — `GET /ephemeris/{ephemerisId}`: Describes an existing ephemeris.
- `UpdateEphemeris` — `PUT /ephemeris/{ephemerisId}`: Updates an existing ephemeris
- `DeleteEphemeris` — `DELETE /ephemeris/{ephemerisId}`: Deletes an ephemeris
- `GetMissionProfile` — `GET /missionprofile/{missionProfileId}`: Returns a mission profile.
- `UpdateMissionProfile` — `PUT /missionprofile/{missionProfileId}`: Updates a mission profile.
- `DeleteMissionProfile` — `DELETE /missionprofile/{missionProfileId}`: Deletes a mission profile.
- `GetAgentConfiguration` — `GET /agent/{agentId}/configuration`: For use by AWS Ground Station Agent and shouldn't be called directly.
- `GetMinuteUsage` — `POST /minute-usage`: Returns the number of reserved minutes used by account.
- `GetSatellite` — `GET /satellite/{satelliteId}`: Returns a satellite.
- `ListContacts` — `POST /contacts`: Returns a list of contacts.
- `ListEphemerides` — `POST /ephemerides`: List existing ephemerides.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-groundstation-2019-05-23-openapi/`.
