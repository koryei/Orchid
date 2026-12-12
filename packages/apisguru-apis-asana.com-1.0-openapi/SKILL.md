---
name: apisguru-apis-asana-com-1-0-openapi
description: Call the Asana API (version 1.0, 167 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-asana.com-1.0-openapi. Use when a task mentions Asana or operations such as getAttachmentsForObject, createAttachmentForObject, getAttachment.
---

# Asana

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Asana API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-asana.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-asana.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://app.asana.com/api/1.0`.
4. Authentication: OAuth 2.0 (`oauth2`), HTTP Bearer (`personalAccessToken`).

## Operations (25 of 167 shown)

- `getAttachmentsForObject` — `GET /attachments`: Get attachments from an object
- `createAttachmentForObject` — `POST /attachments`: Upload an attachment
- `getAttachment` — `GET /attachments/{attachment_gid}`: Get an attachment
- `deleteAttachment` — `DELETE /attachments/{attachment_gid}`: Delete an attachment
- `createBatchRequest` — `POST /batch`: Submit parallel requests
- `createCustomField` — `POST /custom_fields`: Create a custom field
- `getCustomField` — `GET /custom_fields/{custom_field_gid}`: Get a custom field
- `updateCustomField` — `PUT /custom_fields/{custom_field_gid}`: Update a custom field
- `deleteCustomField` — `DELETE /custom_fields/{custom_field_gid}`: Delete a custom field
- `createEnumOptionForCustomField` — `POST /custom_fields/{custom_field_gid}/enum_options`: Create an enum option
- `insertEnumOptionForCustomField` — `POST /custom_fields/{custom_field_gid}/enum_options/insert`: Reorder a custom field's enum
- `updateEnumOption` — `PUT /enum_options/{enum_option_gid}`: Update an enum option
- `getEvents` — `GET /events`: Get events on a resource
- `getGoalRelationships` — `GET /goal_relationships`: Get goal relationships
- `getGoalRelationship` — `GET /goal_relationships/{goal_relationship_gid}`: Get a goal relationship
- `updateGoalRelationship` — `PUT /goal_relationships/{goal_relationship_gid}`: Update a goal relationship
- `getGoals` — `GET /goals`: Get goals
- `createGoal` — `POST /goals`: Create a goal
- `getGoal` — `GET /goals/{goal_gid}`: Get a goal
- `updateGoal` — `PUT /goals/{goal_gid}`: Update a goal
- `deleteGoal` — `DELETE /goals/{goal_gid}`: Delete a goal
- `addFollowers` — `POST /goals/{goal_gid}/addFollowers`: Add a collaborator to a goal
- `addSupportingRelationship` — `POST /goals/{goal_gid}/addSupportingRelationship`: Add a supporting goal relationship
- `getParentGoalsForGoal` — `GET /goals/{goal_gid}/parentGoals`: Get parent goals from a goal
- `removeFollowers` — `POST /goals/{goal_gid}/removeFollowers`: Remove a collaborator from a goal

## Verify

Run `bun test` inside `packages/apisguru-apis-asana.com-1.0-openapi/`.
