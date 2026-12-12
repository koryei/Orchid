---
name: apisguru-apis-twilio-com-twilio-serverless-v1-1-55-0-openapi
description: Call the Twilio - Serverless API (version 1.55.0, 39 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twilio.com-twilioserverlessv1-1.55.0-openapi. Use when a task mentions Twilio - Serverless or operations such as ListService, CreateService, ListAsset.
---

# Twilio - Serverless

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twilio - Serverless API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://serverless.twilio.com`.
4. Authentication: HTTP Basic (`accountSidauthToken`).

## Operations (25 of 39 shown)

- `ListService` — `GET /v1/Services`: Retrieve a list of all Services.
- `CreateService` — `POST /v1/Services`: Create a new Service resource.
- `ListAsset` — `GET /v1/Services/{ServiceSid}/Assets`: Retrieve a list of all Assets.
- `CreateAsset` — `POST /v1/Services/{ServiceSid}/Assets`: Create a new Asset resource.
- `ListAssetVersion` — `GET /v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions`: Retrieve a list of all Asset Versions.
- `FetchAssetVersion` — `GET /v1/Services/{ServiceSid}/Assets/{AssetSid}/Versions/{Sid}`: Retrieve a specific Asset Version.
- `FetchAsset` — `GET /v1/Services/{ServiceSid}/Assets/{Sid}`: Retrieve a specific Asset resource.
- `UpdateAsset` — `POST /v1/Services/{ServiceSid}/Assets/{Sid}`: Update a specific Asset resource.
- `DeleteAsset` — `DELETE /v1/Services/{ServiceSid}/Assets/{Sid}`: Delete an Asset resource.
- `ListBuild` — `GET /v1/Services/{ServiceSid}/Builds`: Retrieve a list of all Builds.
- `CreateBuild` — `POST /v1/Services/{ServiceSid}/Builds`: Create a new Build resource.
- `FetchBuild` — `GET /v1/Services/{ServiceSid}/Builds/{Sid}`: Retrieve a specific Build resource.
- `DeleteBuild` — `DELETE /v1/Services/{ServiceSid}/Builds/{Sid}`: Delete a Build resource.
- `FetchBuildStatus` — `GET /v1/Services/{ServiceSid}/Builds/{Sid}/Status`: Retrieve a specific Build resource.
- `ListEnvironment` — `GET /v1/Services/{ServiceSid}/Environments`: Retrieve a list of all environments.
- `CreateEnvironment` — `POST /v1/Services/{ServiceSid}/Environments`: Create a new environment.
- `ListDeployment` — `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments`: Retrieve a list of all Deployments.
- `CreateDeployment` — `POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments`: Create a new Deployment.
- `FetchDeployment` — `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Deployments/{Sid}`: Retrieve a specific Deployment.
- `ListLog` — `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs`: Retrieve a list of all logs.
- `FetchLog` — `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Logs/{Sid}`: Retrieve a specific log.
- `ListVariable` — `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables`: Retrieve a list of all Variables.
- `CreateVariable` — `POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables`: Create a new Variable.
- `FetchVariable` — `GET /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}`: Retrieve a specific Variable.
- `UpdateVariable` — `POST /v1/Services/{ServiceSid}/Environments/{EnvironmentSid}/Variables/{Sid}`: Update a specific Variable.

## Verify

Run `bun test` inside `packages/apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi/`.
