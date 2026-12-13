---
name: apisguru-apis-amazonaws-com-ssm-incidents-2018-05-10-openapi
description: Call the AWS Systems Manager Incident Manager API (version 2018-05-10, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ssm-incidents-2018-05-10-openapi. Use when a task mentions AWS Systems Manager Incident Manager or operations such as CreateReplicationSet, CreateResponsePlan, CreateTimelineEvent.
---

# AWS Systems Manager Incident Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Systems Manager Incident Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ssm-incidents-2018-05-10-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ssm-incidents-2018-05-10-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ssm-incidents.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 29 shown)

- `CreateReplicationSet` — `POST /createReplicationSet`: A replication set replicates and encrypts your data to the provided Regions with the provided KMS…
- `CreateResponsePlan` — `POST /createResponsePlan`: Creates a response plan that automates the initial response to incidents.
- `CreateTimelineEvent` — `POST /createTimelineEvent`: Creates a custom timeline event on the incident details page of an incident record.
- `DeleteIncidentRecord` — `POST /deleteIncidentRecord`: Delete an incident record from Incident Manager.
- `DeleteReplicationSet` — `POST /deleteReplicationSet#arn`: Deletes all Regions in your replication set.
- `DeleteResourcePolicy` — `POST /deleteResourcePolicy`: Deletes the resource policy that Resource Access Manager uses to share your Incident Manager…
- `DeleteResponsePlan` — `POST /deleteResponsePlan`: Deletes the specified response plan.
- `DeleteTimelineEvent` — `POST /deleteTimelineEvent`: Deletes a timeline event from an incident.
- `GetIncidentRecord` — `GET /getIncidentRecord#arn`: Returns the details for the specified incident record.
- `GetReplicationSet` — `GET /getReplicationSet#arn`: Retrieve your Incident Manager replication set.
- `GetResourcePolicies` — `POST /getResourcePolicies#resourceArn`: Retrieves the resource policies attached to the specified response plan.
- `GetResponsePlan` — `GET /getResponsePlan#arn`: Retrieves the details of the specified response plan.
- `GetTimelineEvent` — `GET /getTimelineEvent#eventId&incidentRecordArn`: Retrieves a timeline event based on its ID and incident record.
- `ListIncidentRecords` — `POST /listIncidentRecords`: Lists all incident records in your account.
- `ListRelatedItems` — `POST /listRelatedItems`: List all related items for an incident record.
- `ListReplicationSets` — `POST /listReplicationSets`: Lists details about the replication set configured in your account.
- `ListResponsePlans` — `POST /listResponsePlans`: Lists all response plans in your account.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: Lists the tags that are attached to the specified response plan.
- `TagResource` — `POST /tags/{resourceArn}`: Adds a tag to a response plan.
- `ListTimelineEvents` — `POST /listTimelineEvents`: Lists timeline events for the specified incident record.
- `PutResourcePolicy` — `POST /putResourcePolicy`: Adds a resource policy to the specified response plan.
- `StartIncident` — `POST /startIncident`: Used to start an incident from CloudWatch alarms, EventBridge events, or manually.
- `UntagResource` — `DELETE /tags/{resourceArn}#tagKeys`: Removes a tag from a resource.
- `UpdateDeletionProtection` — `POST /updateDeletionProtection`: Update deletion protection to either allow or deny deletion of the final Region in a replication…
- `UpdateIncidentRecord` — `POST /updateIncidentRecord`: Update the details of an incident record.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ssm-incidents-2018-05-10-openapi/`.
