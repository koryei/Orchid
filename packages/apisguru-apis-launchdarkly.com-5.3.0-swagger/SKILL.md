---
name: apisguru-apis-launchdarkly-com-5-3-0-swagger
description: Call the LaunchDarkly REST API API (version 5.3.0, 105 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-launchdarkly.com-5.3.0-swagger. Use when a task mentions LaunchDarkly REST API or operations such as getRoot, getRelayProxyConfigs, postRelayAutoConfig.
---

# LaunchDarkly REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the LaunchDarkly REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-launchdarkly.com-5.3.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-launchdarkly.com-5.3.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.launchdarkly.com/api/v2`.
4. Authentication: API key (`Token`).

## Operations (25 of 105 shown)

- `getRoot` — `GET /`: You can issue a GET request to the root resource to find all of the resource categories supported…
- `getRelayProxyConfigs` — `GET /account/relay-auto-configs`: Returns a list of relay proxy configurations in the account.
- `postRelayAutoConfig` — `POST /account/relay-auto-configs`: Create a new relay proxy config.
- `getRelayProxyConfig` — `GET /account/relay-auto-configs/{id}`: Get a single relay proxy configuration by ID.
- `deleteRelayProxyConfig` — `DELETE /account/relay-auto-configs/{id}`: Delete a relay proxy configuration by ID.
- `patchRelayProxyConfig` — `PATCH /account/relay-auto-configs/{id}`: Modify a relay proxy configuration by ID.
- `resetRelayProxyConfig` — `POST /account/relay-auto-configs/{id}/reset`: Reset a relay proxy configuration's secret key with an optional expiry time for the old key.
- `getAuditLogEntries` — `GET /auditlog`: Get a list of all audit log entries. The query parameters allow you to restrict the returned…
- `getAuditLogEntry` — `GET /auditlog/{resourceId}`: Use this endpoint to fetch a single audit log entry by its resouce ID.
- `getDestinations` — `GET /destinations`: Returns a list of all data export destinations.
- `postDestination` — `POST /destinations/{projectKey}/{environmentKey}`: Create a new data export destination
- `getDestination` — `GET /destinations/{projectKey}/{environmentKey}/{destinationId}`: Get a single data export destination by ID
- `deleteDestination` — `DELETE /destinations/{projectKey}/{environmentKey}/{destinationId}`: Get a single data export destination by ID
- `patchDestination` — `PATCH /destinations/{projectKey}/{environmentKey}/{destinationId}`: Perform a partial update to a data export destination.
- `getFeatureFlagStatusAcrossEnvironments` — `GET /flag-status/{projectKey}/{featureFlagKey}`: Get the status for a particular feature flag across environments
- `getFeatureFlagStatuses` — `GET /flag-statuses/{projectKey}/{environmentKey}`: Get a list of statuses for all feature flags. The status includes the last time the feature flag…
- `getFeatureFlagStatus` — `GET /flag-statuses/{projectKey}/{environmentKey}/{featureFlagKey}`: Get the status for a particular feature flag.
- `getFeatureFlags` — `GET /flags/{projectKey}`: Get a list of all features in the given project.
- `postFeatureFlag` — `POST /flags/{projectKey}`: Creates a new feature flag.
- `GET /flags/{projectKey}/{environmentKey}/{featureFlagKey}/dependent-flags`: Get dependent flags for the flag in the environment specified in path parameters
- `getFeatureFlag` — `GET /flags/{projectKey}/{featureFlagKey}`: Get a single feature flag by key.
- `deleteFeatureFlag` — `DELETE /flags/{projectKey}/{featureFlagKey}`: Delete a feature flag in all environments. Be careful-- only delete feature flags that are no…
- `patchFeatureFlag` — `PATCH /flags/{projectKey}/{featureFlagKey}`: Perform a partial update to a feature.
- `copyFeatureFlag` — `POST /flags/{projectKey}/{featureFlagKey}/copy`: Copies the feature flag configuration from one environment to the same feature flag in another…
- `GET /flags/{projectKey}/{featureFlagKey}/dependent-flags`: Get dependent flags across all environments for the flag specified in the path parameters

## Verify

Run `bun test` inside `packages/apisguru-apis-launchdarkly.com-5.3.0-swagger/`.
