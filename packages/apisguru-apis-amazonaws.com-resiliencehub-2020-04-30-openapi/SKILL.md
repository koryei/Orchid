---
name: apisguru-apis-amazonaws-com-resiliencehub-2020-04-30-openapi
description: Call the AWS Resilience Hub API (version 2020-04-30, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi. Use when a task mentions AWS Resilience Hub or operations such as AddDraftAppVersionResourceMappings, BatchUpdateRecommendationStatus, CreateApp.
---

# AWS Resilience Hub

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Resilience Hub API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://resiliencehub.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 54 shown)

- `AddDraftAppVersionResourceMappings` — `POST /add-draft-app-version-resource-mappings`: Adds the resource mapping for the draft application version.
- `BatchUpdateRecommendationStatus` — `POST /batch-update-recommendation-status`: Enables you to include or exclude one or more operational recommendations.
- `CreateApp` — `POST /create-app`: Creates an Resilience Hub application.
- `CreateAppVersionAppComponent` — `POST /create-app-version-app-component`: Creates a new Application Component in the Resilience Hub application.
- `CreateAppVersionResource` — `POST /create-app-version-resource`: Adds a resource to the Resilience Hub application and assigns it to the specified Application…
- `CreateRecommendationTemplate` — `POST /create-recommendation-template`: Creates a new recommendation template for the Resilience Hub application.
- `CreateResiliencyPolicy` — `POST /create-resiliency-policy`: Creates a resiliency policy for an application.
- `DeleteApp` — `POST /delete-app`: Deletes an Resilience Hub application.
- `DeleteAppAssessment` — `POST /delete-app-assessment`: Deletes an Resilience Hub application assessment.
- `DeleteAppInputSource` — `POST /delete-app-input-source`: Deletes the input source and all of its imported resources from the Resilience Hub application.
- `DeleteAppVersionAppComponent` — `POST /delete-app-version-app-component`: Deletes an Application Component from the Resilience Hub application.
- `DeleteAppVersionResource` — `POST /delete-app-version-resource`: Deletes a resource from the Resilience Hub application.
- `DeleteRecommendationTemplate` — `POST /delete-recommendation-template`: Deletes a recommendation template.
- `DeleteResiliencyPolicy` — `POST /delete-resiliency-policy`: Deletes a resiliency policy.
- `DescribeApp` — `POST /describe-app`: Describes an Resilience Hub application.
- `DescribeAppAssessment` — `POST /describe-app-assessment`: Describes an assessment for an Resilience Hub application.
- `DescribeAppVersion` — `POST /describe-app-version`: Describes the Resilience Hub application version.
- `DescribeAppVersionAppComponent` — `POST /describe-app-version-app-component`: Describes an Application Component in the Resilience Hub application.
- `DescribeAppVersionResource` — `POST /describe-app-version-resource`: Describes a resource of the Resilience Hub application.
- `DescribeAppVersionResourcesResolutionStatus` — `POST /describe-app-version-resources-resolution-status`: Returns the resolution status for the specified resolution identifier for an application version.
- `DescribeAppVersionTemplate` — `POST /describe-app-version-template`: Describes details about an Resilience Hub application.
- `DescribeDraftAppVersionResourcesImportStatus` — `POST /describe-draft-app-version-resources-import-status`: Describes the status of importing resources to an application version.
- `DescribeResiliencyPolicy` — `POST /describe-resiliency-policy`: Describes a specified resiliency policy for an Resilience Hub application.
- `ImportResourcesToDraftAppVersion` — `POST /import-resources-to-draft-app-version`: Imports resources to Resilience Hub application draft version from different input sources.
- `ListAlarmRecommendations` — `POST /list-alarm-recommendations`: Lists the alarm recommendations for an Resilience Hub application.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi/`.
