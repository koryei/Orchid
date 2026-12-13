---
name: apisguru-apis-amazonaws-com-resiliencehub-2020-04-30-openapi
description: Call the AWS Resilience Hub API (version 2020-04-30, 54 operations) from TypeScript or through MCP tools, using the zero-dependency Orchid package apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi. Use when a task mentions AWS Resilience Hub, resiliency policies, resiliency assessments, application components, or operations such as CreateApp, StartAppAssessment, ListAlarmRecommendations.
---

# AWS Resilience Hub

<!-- orchid-docs: polished -->

Resilience Hub is an AWS service that checks how well an application would recover from a disruption. It groups your resources into an application, runs an assessment against a resiliency policy, and returns recommendations.

## When to use this

Reach for this package when a request is about Resilience Hub. For example:

- "Create a Resilience Hub application called payments-app."
- "List my Resilience Hub applications."
- "Import resources from a CloudFormation stack into the draft app version."
- "Start a resiliency assessment for this application and show me the result."
- "Show the alarm, SOP or test recommendations for this assessment."
- "Which resources are not supported by Resilience Hub?"
- "Publish the app version, then list its versions."
- "Tag this Resilience Hub resource, or list its tags."
- "Create or update a resiliency policy with recovery time objective (RTO) and recovery point objective (RPO) targets."

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi/src/client.ts`. Use `createClient({ region })` or `new ResilienceHubClient(config)`. `SDK_ENDPOINTS` lists every operation as `{ method, path, operationId }`.
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict Zod input schema, and `MCP_SERVER` is a ready server.
3. Base URL: `https://resiliencehub.<region>.amazonaws.com`, default region `us-east-1`.
4. Authentication: AWS Signature Version 4 in the `Authorization` header (the OpenAPI document calls it the `hmac` API key scheme). The package does not sign requests, so pass signed headers through the client's `headers` option.

In MCP tool names, camel case becomes snake case with underscores: `CreateApp` is `create_app`, `ListApps` is `list_apps`, `TagResource` is `tag_resource`.

## Key operations

- `CreateApp` - `POST /create-app`: creates an application. Takes at least `{ name }`.
- `ListApps` - `GET /list-apps`: lists applications. Optional query fields include `name`, `appArn` and `maxResults`.
- `DescribeApp` - `POST /describe-app`: describes one application. Takes `{ appArn }`.
- `ImportResourcesToDraftAppVersion` - `POST /import-resources-to-draft-app-version`: imports resources into the draft version.
- `PublishAppVersion` - `POST /publish-app-version`: publishes the draft version so it can be assessed.
- `StartAppAssessment` - `POST /start-app-assessment`: runs an assessment. Takes `{ appArn, appVersion, assessmentName }`.
- `DescribeAppAssessment` - `POST /describe-app-assessment`: returns one assessment. Takes `{ assessmentArn }`.
- `ListAlarmRecommendations` - `POST /list-alarm-recommendations`: lists alarm recommendations for an assessment.
- `ListTagsForResource` - `GET /tags/{resourceArn}`: lists the tags of a resource.
- `TagResource` - `POST /tags/{resourceArn}`: adds tags to a resource.
- `UntagResource` - `DELETE /tags/{resourceArn}#tagKeys`: removes tags from a resource.

The README of this package has a runnable TypeScript example and the full call shapes.

## Errors and retries

A non-2xx response throws `ResilienceHubApiError` with `status` and `body`. The client retries HTTP 429, 500, 502, 503 and 504, and honours `Retry-After`. In MCP, a failure comes back as a result with `isError: true` and the status code in the text, for example `403: HTTP 403 for TagResource`.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-resiliencehub-2020-04-30-openapi/`.
