---
name: apisguru-apis-amazonaws-com-customer-profiles-2020-08-15-openapi
description: Call the Amazon Connect Customer Profiles API (version 2020-08-15, 51 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-customer-profiles-2020-08-15-openapi. Use when a task mentions Amazon Connect Customer Profiles or operations such as AddProfileKey, GetCalculatedAttributeDefinition, UpdateCalculatedAttributeDefinition.
---

# Amazon Connect Customer Profiles

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Connect Customer Profiles API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-customer-profiles-2020-08-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-customer-profiles-2020-08-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://profile.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 51 shown)

- `AddProfileKey` — `POST /domains/{DomainName}/profiles/keys`: Associates a new key value with a specific profile, such as a Contact Record ContactId.
- `GetCalculatedAttributeDefinition` — `GET /domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}`: Provides more information on a calculated attribute definition for Customer Profiles.
- `UpdateCalculatedAttributeDefinition` — `PUT /domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}`: Updates an existing calculated attribute definition.
- `CreateCalculatedAttributeDefinition` — `POST /domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}`: Creates a new calculated attribute definition.
- `DeleteCalculatedAttributeDefinition` — `DELETE /domains/{DomainName}/calculated-attributes/{CalculatedAttributeName}`: Deletes an existing calculated attribute definition.
- `GetDomain` — `GET /domains/{DomainName}`: Returns information about a specific domain.
- `UpdateDomain` — `PUT /domains/{DomainName}`: Updates the properties of a domain, including creating or selecting a dead letter queue or an…
- `CreateDomain` — `POST /domains/{DomainName}`: Creates a domain, which is a container for all customer data, such as customer profile attributes…
- `DeleteDomain` — `DELETE /domains/{DomainName}`: Deletes a specific domain and all of its customer data, such as customer profile attributes and…
- `GetEventStream` — `GET /domains/{DomainName}/event-streams/{EventStreamName}`: Returns information about the specified event stream in a specific domain.
- `CreateEventStream` — `POST /domains/{DomainName}/event-streams/{EventStreamName}`: Creates an event stream, which is a subscription to real-time events, such as when profiles are…
- `DeleteEventStream` — `DELETE /domains/{DomainName}/event-streams/{EventStreamName}`: Disables and deletes the specified event stream.
- `CreateIntegrationWorkflow` — `POST /domains/{DomainName}/workflows/integrations`: Creates an integration workflow.
- `UpdateProfile` — `PUT /domains/{DomainName}/profiles`: Updates the properties of a profile.
- `CreateProfile` — `POST /domains/{DomainName}/profiles`: Creates a standard profile.
- `DeleteIntegration` — `POST /domains/{DomainName}/integrations/delete`: Removes an integration from a specific domain.
- `DeleteProfile` — `POST /domains/{DomainName}/profiles/delete`: Deletes the standard customer profile and all data pertaining to the profile.
- `DeleteProfileKey` — `POST /domains/{DomainName}/profiles/keys/delete`: Removes a searchable key from a customer profile.
- `DeleteProfileObject` — `POST /domains/{DomainName}/profiles/objects/delete`: Removes an object associated with a profile of a given ProfileObjectType.
- `GetProfileObjectType` — `GET /domains/{DomainName}/object-types/{ObjectTypeName}`: Returns the object types for a specific domain.
- `PutProfileObjectType` — `PUT /domains/{DomainName}/object-types/{ObjectTypeName}`: Defines a ProfileObjectType.
- `DeleteProfileObjectType` — `DELETE /domains/{DomainName}/object-types/{ObjectTypeName}`: Removes a ProfileObjectType from a specific domain as well as removes all the ProfileObjects of…
- `GetWorkflow` — `GET /domains/{DomainName}/workflows/{WorkflowId}`: Get details of specified workflow.
- `DeleteWorkflow` — `DELETE /domains/{DomainName}/workflows/{WorkflowId}`: Deletes the specified workflow and all its corresponding resources.
- `GetAutoMergingPreview` — `POST /domains/{DomainName}/identity-resolution-jobs/auto-merging-preview`: Tests the auto-merging settings of your Identity Resolution Job without merging your data.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-customer-profiles-2020-08-15-openapi/`.
