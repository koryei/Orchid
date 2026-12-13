---
name: apisguru-apis-amazonaws-com-sesv2-2019-09-27-openapi
description: Call the Amazon Simple Email Service API (version 2019-09-27, 87 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sesv2-2019-09-27-openapi. Use when a task mentions Amazon Simple Email Service or operations such as BatchGetMetricData, ListConfigurationSets, CreateConfigurationSet.
---

# Amazon Simple Email Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Simple Email Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sesv2-2019-09-27-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sesv2-2019-09-27-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://email.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 87 shown)

- `BatchGetMetricData` — `POST /v2/email/metrics/batch`: Retrieves batches of metric data collected based on your sending activity.
- `ListConfigurationSets` — `GET /v2/email/configuration-sets`: List all of the configuration sets associated with your account in the current region.
- `CreateConfigurationSet` — `POST /v2/email/configuration-sets`: Create a configuration set.
- `GetConfigurationSetEventDestinations` — `GET /v2/email/configuration-sets/{ConfigurationSetName}/event-destinations`: Retrieve a list of event destinations that are associated with a configuration set.
- `CreateConfigurationSetEventDestination` — `POST /v2/email/configuration-sets/{ConfigurationSetName}/event-destinations`: Create an event destination.
- `ListContacts` — `GET /v2/email/contact-lists/{ContactListName}/contacts`: Lists the contacts present in a specific contact list.
- `CreateContact` — `POST /v2/email/contact-lists/{ContactListName}/contacts`: Creates a contact, which is an end-user who is receiving the email, and adds them to a contact list.
- `ListContactLists` — `GET /v2/email/contact-lists`: Lists all of the contact lists available.
- `CreateContactList` — `POST /v2/email/contact-lists`: Creates a contact list.
- `ListCustomVerificationEmailTemplates` — `GET /v2/email/custom-verification-email-templates`: Lists the existing custom verification email templates for your account in the current Amazon Web…
- `CreateCustomVerificationEmailTemplate` — `POST /v2/email/custom-verification-email-templates`: Creates a new custom verification email template.
- `ListDedicatedIpPools` — `GET /v2/email/dedicated-ip-pools`: List all of the dedicated IP pools that exist in your Amazon Web Services account in the current…
- `CreateDedicatedIpPool` — `POST /v2/email/dedicated-ip-pools`: Create a new pool of dedicated IP addresses.
- `CreateDeliverabilityTestReport` — `POST /v2/email/deliverability-dashboard/test`: Create a new predictive inbox placement test.
- `ListEmailIdentities` — `GET /v2/email/identities`: Returns a list of all of the email identities that are associated with your Amazon Web Services…
- `CreateEmailIdentity` — `POST /v2/email/identities`: Starts the process of verifying an email identity.
- `UpdateEmailIdentityPolicy` — `PUT /v2/email/identities/{EmailIdentity}/policies/{PolicyName}`: Updates the specified sending authorization policy for the given identity (an email address or a…
- `CreateEmailIdentityPolicy` — `POST /v2/email/identities/{EmailIdentity}/policies/{PolicyName}`: Creates the specified sending authorization policy for the given identity (an email address or a…
- `DeleteEmailIdentityPolicy` — `DELETE /v2/email/identities/{EmailIdentity}/policies/{PolicyName}`: Deletes the specified sending authorization policy for the given identity (an email address or a…
- `ListEmailTemplates` — `GET /v2/email/templates`: Lists the email templates present in your Amazon SES account in the current Amazon Web Services…
- `CreateEmailTemplate` — `POST /v2/email/templates`: Creates an email template.
- `ListImportJobs` — `GET /v2/email/import-jobs`: Lists all of the import jobs.
- `CreateImportJob` — `POST /v2/email/import-jobs`: Creates an import job for a data destination.
- `GetConfigurationSet` — `GET /v2/email/configuration-sets/{ConfigurationSetName}`: Get information about an existing configuration set, including the dedicated IP pool that it's…
- `DeleteConfigurationSet` — `DELETE /v2/email/configuration-sets/{ConfigurationSetName}`: Delete an existing configuration set.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sesv2-2019-09-27-openapi/`.
