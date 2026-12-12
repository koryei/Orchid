---
name: apisguru-apis-twilio-com-twilio-supersim-v1-1-55-0-openapi
description: Call the Twilio - Supersim API (version 1.55.0, 31 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twiliosupersimv1-1.55.0-openapi. Use when a task mentions Twilio - Supersim or operations such as ListEsimProfile, CreateEsimProfile, FetchEsimProfile.
---

# Twilio - Supersim

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Supersim API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://supersim.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 31 shown)

- `ListEsimProfile` — `GET /v1/ESimProfiles`: Retrieve a list of eSIM Profiles.
- `CreateEsimProfile` — `POST /v1/ESimProfiles`: Order an eSIM Profile.
- `FetchEsimProfile` — `GET /v1/ESimProfiles/{Sid}`: Fetch an eSIM Profile.
- `ListFleet` — `GET /v1/Fleets`: Retrieve a list of Fleets from your account.
- `CreateFleet` — `POST /v1/Fleets`: Create a Fleet
- `FetchFleet` — `GET /v1/Fleets/{Sid}`: Fetch a Fleet instance from your account.
- `UpdateFleet` — `POST /v1/Fleets/{Sid}`: Updates the given properties of a Super SIM Fleet instance from your account.
- `ListIpCommand` — `GET /v1/IpCommands`: Retrieve a list of IP Commands from your account.
- `CreateIpCommand` — `POST /v1/IpCommands`: Send an IP Command to a Super SIM.
- `FetchIpCommand` — `GET /v1/IpCommands/{Sid}`: Fetch IP Command instance from your account.
- `ListNetworkAccessProfile` — `GET /v1/NetworkAccessProfiles`: Retrieve a list of Network Access Profiles from your account.
- `CreateNetworkAccessProfile` — `POST /v1/NetworkAccessProfiles`: Create a new Network Access Profile
- `ListNetworkAccessProfileNetwork` — `GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks`: Retrieve a list of Network Access Profile resource's Network resource.
- `CreateNetworkAccessProfileNetwork` — `POST /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks`: Add a Network resource to the Network Access Profile resource.
- `FetchNetworkAccessProfileNetwork` — `GET /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}`: Fetch a Network Access Profile resource's Network resource.
- `DeleteNetworkAccessProfileNetwork` — `DELETE /v1/NetworkAccessProfiles/{NetworkAccessProfileSid}/Networks/{Sid}`: Remove a Network resource from the Network Access Profile resource's.
- `FetchNetworkAccessProfile` — `GET /v1/NetworkAccessProfiles/{Sid}`: Fetch a Network Access Profile instance from your account.
- `UpdateNetworkAccessProfile` — `POST /v1/NetworkAccessProfiles/{Sid}`: Updates the given properties of a Network Access Profile in your account.
- `ListNetwork` — `GET /v1/Networks`: Retrieve a list of Network resources.
- `FetchNetwork` — `GET /v1/Networks/{Sid}`: Fetch a Network resource.
- `ListSettingsUpdate` — `GET /v1/SettingsUpdates`: Retrieve a list of Settings Updates.
- `ListSim` — `GET /v1/Sims`: Retrieve a list of Super SIMs from your account.
- `CreateSim` — `POST /v1/Sims`: Register a Super SIM to your Account
- `FetchSim` — `GET /v1/Sims/{Sid}`: Fetch a Super SIM instance from your account.
- `UpdateSim` — `POST /v1/Sims/{Sid}`: Updates the given properties of a Super SIM instance from your account.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/`.
