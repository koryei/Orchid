---
name: apisguru-apis-amazonaws-com-pinpoint-2016-12-01-openapi
description: Call the Amazon Pinpoint API (version 2016-12-01, 122 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-pinpoint-2016-12-01-openapi. Use when a task mentions Amazon Pinpoint or operations such as GetApps, CreateApp, GetCampaigns.
---

# Amazon Pinpoint

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Pinpoint API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-pinpoint-2016-12-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-pinpoint-2016-12-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://pinpoint.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 122 shown)

- `GetApps` — `GET /v1/apps`: Retrieves information about all the applications that are associated with your Amazon Pinpoint…
- `CreateApp` — `POST /v1/apps`: Creates an application.
- `GetCampaigns` — `GET /v1/apps/{application-id}/campaigns`: Retrieves information about the status, configuration, and other settings for all the campaigns…
- `CreateCampaign` — `POST /v1/apps/{application-id}/campaigns`: Creates a new campaign for an application or updates the settings of an existing campaign for an…
- `GetEmailTemplate` — `GET /v1/templates/{template-name}/email`: Retrieves the content and settings of a message template for messages that are sent through the…
- `UpdateEmailTemplate` — `PUT /v1/templates/{template-name}/email`: Updates an existing message template for messages that are sent through the email channel.
- `CreateEmailTemplate` — `POST /v1/templates/{template-name}/email`: Creates a message template for messages that are sent through the email channel.
- `DeleteEmailTemplate` — `DELETE /v1/templates/{template-name}/email`: Deletes a message template for messages that were sent through the email channel.
- `GetExportJobs` — `GET /v1/apps/{application-id}/jobs/export`: Retrieves information about the status and settings of all the export jobs for an application.
- `CreateExportJob` — `POST /v1/apps/{application-id}/jobs/export`: Creates an export job for an application.
- `GetImportJobs` — `GET /v1/apps/{application-id}/jobs/import`: Retrieves information about the status and settings of all the import jobs for an application.
- `CreateImportJob` — `POST /v1/apps/{application-id}/jobs/import`: Creates an import job for an application.
- `GetInAppTemplate` — `GET /v1/templates/{template-name}/inapp`: Retrieves the content and settings of a message template for messages sent through the in-app…
- `UpdateInAppTemplate` — `PUT /v1/templates/{template-name}/inapp`: Updates an existing message template for messages sent through the in-app message channel.
- `CreateInAppTemplate` — `POST /v1/templates/{template-name}/inapp`: Creates a new message template for messages using the in-app message channel.
- `DeleteInAppTemplate` — `DELETE /v1/templates/{template-name}/inapp`: Deletes a message template for messages sent using the in-app message channel.
- `ListJourneys` — `GET /v1/apps/{application-id}/journeys`: Retrieves information about the status, configuration, and other settings for all the journeys…
- `CreateJourney` — `POST /v1/apps/{application-id}/journeys`: Creates a journey for an application.
- `GetPushTemplate` — `GET /v1/templates/{template-name}/push`: Retrieves the content and settings of a message template for messages that are sent through a push…
- `UpdatePushTemplate` — `PUT /v1/templates/{template-name}/push`: Updates an existing message template for messages that are sent through a push notification channel.
- `CreatePushTemplate` — `POST /v1/templates/{template-name}/push`: Creates a message template for messages that are sent through a push notification channel.
- `DeletePushTemplate` — `DELETE /v1/templates/{template-name}/push`: Deletes a message template for messages that were sent through a push notification channel.
- `GetRecommenderConfigurations` — `GET /v1/recommenders`: Retrieves information about all the recommender model configurations that are associated with your…
- `CreateRecommenderConfiguration` — `POST /v1/recommenders`: Creates an Amazon Pinpoint configuration for a recommender model.
- `GetSegments` — `GET /v1/apps/{application-id}/segments`: Retrieves information about the configuration, dimension, and other settings for all the segments…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-pinpoint-2016-12-01-openapi/`.
