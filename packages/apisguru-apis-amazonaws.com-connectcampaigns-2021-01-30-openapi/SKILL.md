---
name: apisguru-apis-amazonaws-com-connectcampaigns-2021-01-30-openapi
description: Call the AmazonConnectCampaignService API (version 2021-01-30, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-connectcampaigns-2021-01-30-openapi. Use when a task mentions AmazonConnectCampaignService or operations such as CreateCampaign, DescribeCampaign, DeleteCampaign.
---

# AmazonConnectCampaignService

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AmazonConnectCampaignService API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-connectcampaigns-2021-01-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-connectcampaigns-2021-01-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://connect-campaigns.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (22)

- `CreateCampaign` — `PUT /campaigns`: Creates a campaign for the specified Amazon Connect account.
- `DescribeCampaign` — `GET /campaigns/{id}`: Describes the specific campaign.
- `DeleteCampaign` — `DELETE /campaigns/{id}`: Deletes a campaign from the specified Amazon Connect account.
- `GetConnectInstanceConfig` — `GET /connect-instance/{connectInstanceId}/config`: Get the specific Connect instance config.
- `DeleteConnectInstanceConfig` — `DELETE /connect-instance/{connectInstanceId}/config`: Deletes a connect instance config from the specified AWS account.
- `GetInstanceOnboardingJobStatus` — `GET /connect-instance/{connectInstanceId}/onboarding`: Get the specific instance onboarding job status.
- `StartInstanceOnboardingJob` — `PUT /connect-instance/{connectInstanceId}/onboarding`: Onboard the specific Amazon Connect instance to Connect Campaigns.
- `DeleteInstanceOnboardingJob` — `DELETE /connect-instance/{connectInstanceId}/onboarding`: Delete the Connect Campaigns onboarding job for the specified Amazon Connect instance.
- `GetCampaignState` — `GET /campaigns/{id}/state`: Get state of a campaign for the specified Amazon Connect account.
- `GetCampaignStateBatch` — `POST /campaigns-state`: Get state of campaigns for the specified Amazon Connect account.
- `ListCampaigns` — `POST /campaigns-summary`: Provides summary information about the campaigns under the specified Amazon Connect account.
- `ListTagsForResource` — `GET /tags/{arn}`: List tags for a resource.
- `TagResource` — `POST /tags/{arn}`: Tag a resource.
- `PauseCampaign` — `POST /campaigns/{id}/pause`: Pauses a campaign for the specified Amazon Connect account.
- `PutDialRequestBatch` — `PUT /campaigns/{id}/dial-requests`: Creates dials requests for the specified campaign Amazon Connect account.
- `ResumeCampaign` — `POST /campaigns/{id}/resume`: Stops a campaign for the specified Amazon Connect account.
- `StartCampaign` — `POST /campaigns/{id}/start`: Starts a campaign for the specified Amazon Connect account.
- `StopCampaign` — `POST /campaigns/{id}/stop`: Stops a campaign for the specified Amazon Connect account.
- `UntagResource` — `DELETE /tags/{arn}#tagKeys`: Untag a resource.
- `UpdateCampaignDialerConfig` — `POST /campaigns/{id}/dialer-config`: Updates the dialer config of a campaign.
- `UpdateCampaignName` — `POST /campaigns/{id}/name`: Updates the name of a campaign.
- `UpdateCampaignOutboundCallConfig` — `POST /campaigns/{id}/outbound-call-config`: Updates the outbound call config of a campaign.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-connectcampaigns-2021-01-30-openapi/`.
