---
name: apisguru-apis-googleapis-com-connectors-v1-openapi
description: Call the Connectors API (version v1, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-connectors-v1-openapi. Use when a task mentions Connectors API, Google Cloud connections, connector versions, managed zones, event subscriptions, endpoint attachments, or operations such as connectors.projects.locations.connections.list, connectors.projects.locations.connections.create, connectors.projects.locations.providers.connectors.versions.eventtypes.get.
---

# Connectors API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Connectors API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "List the connections in my Google Cloud project."
- "Create a connection for this connector version."
- "Show the providers, connectors or connector versions available."
- "List the event types of a connector version."
- "Create, list or retry an event subscription."
- "Create or patch a managed zone."
- "Create or list endpoint attachments."
- "Refresh the runtime schema of a connection, or list its actions and entity types."
- "Cancel, list or delete a long-running operation."
- "Who can access this resource? Get, set or test its IAM policy."
- "List the locations supported by Connectors."

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-connectors-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-connectors-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `callMcpTool(name, args, client)` runs one.
3. Base URL: `https://connectors.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`), both with the `cloud-platform` scope. Pass an access token as `token` or `getToken`, or an API key as `apiKey`.
5. Resource names look like `projects/<project>/locations/<location>/...`. Most resources only support the `global` location.

## Operations (35)

| Tool | What it does |
|---|---|
| `list_connections` | List connections in a project and location. |
| `create_connection` | Create a connection. |
| `list_connectors` | List connectors of a provider. |
| `list_connector_versions` | List versions of a connector. |
| `list_providers` | List providers. |
| `get_event_type` / `list_event_types` | Read one event type, or all of them for a connector version. |
| `list_event_subscriptions` / `create_event_subscription` / `retry_event_subscription` | Manage event subscriptions. |
| `get_action` / `list_actions` | Read runtime action schemas of a connection. |
| `get_entity_type` / `list_entity_types` | Read runtime entity type schemas of a connection. |
| `list_runtime_action_schemas` / `list_runtime_entity_schemas` | List runtime schemas by name filter. |
| `refresh_connection_schema_metadata` | Refresh a connection's runtime schema. |
| `repair_eventing` | Repair eventing subscriptions of a connection. |
| `listen_event` | Listen to an event. |
| `list_managed_zones` / `create_managed_zone` / `patch_managed_zone` | Manage managed zones. |
| `list_endpoint_attachments` / `create_endpoint_attachment` | Manage endpoint attachments. |
| `list_custom_connectors` / `create_custom_connector` | Manage custom connectors. |
| `list_custom_connector_versions` / `create_custom_connector_version` | Manage custom connector versions. |
| `list_locations` | List supported locations. |
| `list_operations` / `cancel_operation` / `delete_operation` | Work with long-running operations. |
| `get_iam_policy` / `set_iam_policy` / `test_iam_permissions` | Read or change access control. |

The full OpenAPI operation ids are long, for example `connectors.projects.locations.connections.list` or `connectors.projects.locations.global.managedZones.create`. `SDK_ENDPOINTS` maps each one to its method and path.

## Notes for assistants

- Creating resources returns a long-running `Operation`, not the finished resource. Poll it with `list_operations` using its `name`.
- Delete and IAM calls are hard to undo. Confirm with the person first.
- The MCP schemas are strict: unknown fields are rejected, and resource names must not contain traversal segments.
- Errors arrive as `ConnectorsApiError` with a `status` and a parsed `body`. A 401 usually means a missing or expired token; 403 means the token lacks the `cloud-platform` scope; 404 means the resource name is wrong.
- Requests retry on 429, 502, 503 and 504 and time out after 15 seconds unless configured otherwise.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-connectors-v1-openapi/`.
