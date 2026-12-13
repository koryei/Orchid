---
name: apisguru-apis-amazonaws-com-pinpoint-email-2018-07-26-openapi
description: Call the Amazon Pinpoint Email Service API (version 2018-07-26, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-pinpoint-email-2018-07-26-openapi. Use when a task mentions Amazon Pinpoint Email Service or operations such as ListConfigurationSets, CreateConfigurationSet, GetConfigurationSetEventDestinations.
---

# Amazon Pinpoint Email Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Pinpoint Email Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-pinpoint-email-2018-07-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-pinpoint-email-2018-07-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://email.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 42 shown)

- `ListConfigurationSets` — `GET /v1/email/configuration-sets`: List all of the configuration sets associated with your Amazon Pinpoint account in the current…
- `CreateConfigurationSet` — `POST /v1/email/configuration-sets`: Create a configuration set.
- `GetConfigurationSetEventDestinations` — `GET /v1/email/configuration-sets/{ConfigurationSetName}/event-destinations`: Retrieve a list of event destinations that are associated with a configuration set.
- `CreateConfigurationSetEventDestination` — `POST /v1/email/configuration-sets/{ConfigurationSetName}/event-destinations`: Create an event destination.
- `ListDedicatedIpPools` — `GET /v1/email/dedicated-ip-pools`: List all of the dedicated IP pools that exist in your Amazon Pinpoint account in the current AWS…
- `CreateDedicatedIpPool` — `POST /v1/email/dedicated-ip-pools`: Create a new pool of dedicated IP addresses.
- `CreateDeliverabilityTestReport` — `POST /v1/email/deliverability-dashboard/test`: Create a new predictive inbox placement test.
- `ListEmailIdentities` — `GET /v1/email/identities`: Returns a list of all of the email identities that are associated with your Amazon Pinpoint account.
- `CreateEmailIdentity` — `POST /v1/email/identities`: Verifies an email identity for use with Amazon Pinpoint.
- `GetConfigurationSet` — `GET /v1/email/configuration-sets/{ConfigurationSetName}`: Get information about an existing configuration set, including the dedicated IP pool that it's…
- `DeleteConfigurationSet` — `DELETE /v1/email/configuration-sets/{ConfigurationSetName}`: Delete an existing configuration set.
- `UpdateConfigurationSetEventDestination` — `PUT /v1/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}`: Update the configuration of an event destination for a configuration set.
- `DeleteConfigurationSetEventDestination` — `DELETE /v1/email/configuration-sets/{ConfigurationSetName}/event-destinations/{EventDestinationName}`: Delete an event destination.
- `DeleteDedicatedIpPool` — `DELETE /v1/email/dedicated-ip-pools/{PoolName}`: Delete a dedicated IP pool.
- `GetEmailIdentity` — `GET /v1/email/identities/{EmailIdentity}`: Provides information about a specific identity associated with your Amazon Pinpoint account…
- `DeleteEmailIdentity` — `DELETE /v1/email/identities/{EmailIdentity}`: Deletes an email identity that you previously verified for use with Amazon Pinpoint.
- `GetAccount` — `GET /v1/email/account`: Obtain information about the email-sending status and capabilities of your Amazon Pinpoint account…
- `GetBlacklistReports` — `GET /v1/email/deliverability-dashboard/blacklist-report#BlacklistItemNames`: Retrieve a list of the blacklists that your dedicated IP addresses appear on.
- `GetDedicatedIp` — `GET /v1/email/dedicated-ips/{IP}`: Get information about a dedicated IP address, including the name of the dedicated IP pool that…
- `GetDedicatedIps` — `GET /v1/email/dedicated-ips`: List the dedicated IP addresses that are associated with your Amazon Pinpoint account.
- `GetDeliverabilityDashboardOptions` — `GET /v1/email/deliverability-dashboard`: Retrieve information about the status of the Deliverability dashboard for your Amazon Pinpoint…
- `PutDeliverabilityDashboardOption` — `PUT /v1/email/deliverability-dashboard`: Enable or disable the Deliverability dashboard for your Amazon Pinpoint account.
- `GetDeliverabilityTestReport` — `GET /v1/email/deliverability-dashboard/test-reports/{ReportId}`: Retrieve the results of a predictive inbox placement test.
- `GetDomainDeliverabilityCampaign` — `GET /v1/email/deliverability-dashboard/campaigns/{CampaignId}`: Retrieve all the deliverability data for a specific campaign.
- `GetDomainStatisticsReport` — `GET /v1/email/deliverability-dashboard/statistics-report/{Domain}#StartDate&EndDate`: Retrieve inbox placement and engagement rates for the domains that you use to send email.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-pinpoint-email-2018-07-26-openapi/`.
