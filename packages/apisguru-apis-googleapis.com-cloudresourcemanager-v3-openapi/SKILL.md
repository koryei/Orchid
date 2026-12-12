---
name: apisguru-apis-googleapis-com-cloudresourcemanager-v3-openapi
description: Call the Cloud Resource Manager API (version v3, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudresourcemanager-v3-openapi. Use when a task mentions Cloud Resource Manager, Google Cloud folders, projects, liens, tags, TagKeys, TagValues, TagBindings, TagHolds, or IAM policies on TagValues.
---

# Cloud Resource Manager API

<!-- orchid-docs: polished -->

## When to use this

Use it when you need to talk to the Cloud Resource Manager API and want a
typed, dependency-free client or ready-made MCP tools instead of writing HTTP
calls by hand.

Trigger phrases that should bring you here:

- "list the folders under organization 123" or "create a folder in the resource hierarchy"
- "search folders by display name" or "find projects whose name starts with how"
- "create a project", "move a project to another folder" or "undelete a project"
- "list the projects under this folder"
- "add a Lien to a project" or "list the Liens on this resource"
- "list TagKeys for this organization" or "create a TagKey"
- "list TagValues under a TagKey" or "look up a TagValue by namespaced name"
- "bind a TagValue to a resource" (TagBinding)
- "create a TagHold" or "delete a TagHold so the TagValue can be deleted"
- "get, set or test the IAM policy on a TagValue"
- "which tags apply to this resource" (effective tags)
- "search organizations by domain"

## How to use it

1. SDK: the client lives in
   `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v3-openapi/src/client.ts`.
   `SDK_ENDPOINTS` lists every operation (method, path, operation id). Use
   `new OrchidClient(options)` or `createClient(options)`.
2. MCP: the tools live in
   `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v3-openapi/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation with a strict input schema, and
   `createMcpServer(client)` groups them into a server with `listTools` and
   `callTool`.
3. Base URL: `https://cloudresourcemanager.googleapis.com/`.
4. Authentication: an OAuth 2.0 access token passed as `token`. The API
   describes an implicit flow (`Oauth2`) and an authorization-code flow
   (`Oauth2c`), both with the `cloud-platform` and `cloud-platform.read-only`
   scopes.

Minimal call:

```ts
const folders = await client.foldersList({ parent: "organizations/123" });
```

## Operations (25 of 28 shown)

- `cloudresourcemanager.effectiveTags.list` - `GET /v3/effectiveTags`: Return a list of effective tags for the given Google Cloud resource, as specified in parent.
- `cloudresourcemanager.folders.list` - `GET /v3/folders`: Lists the folders that are direct descendants of supplied parent resource.
- `cloudresourcemanager.folders.create` - `POST /v3/folders`: Creates a folder in the resource hierarchy.
- `cloudresourcemanager.folders.search` - `GET /v3/folders:search`: Search for folders that match specific filter criteria.
- `cloudresourcemanager.liens.list` - `GET /v3/liens`: List all Liens applied to the parent resource.
- `cloudresourcemanager.liens.create` - `POST /v3/liens`: Create a Lien which applies to the resource denoted by the parent field.
- `cloudresourcemanager.organizations.search` - `GET /v3/organizations:search`: Searches organization resources that are visible to the user and satisfy the specified filter.
- `cloudresourcemanager.projects.list` - `GET /v3/projects`: Lists projects that are direct children of the specified folder or organization resource.
- `cloudresourcemanager.projects.create` - `POST /v3/projects`: Request that a new project be created.
- `cloudresourcemanager.projects.search` - `GET /v3/projects:search`: Search for projects that the caller has the resourcemanager.projects.get permission on, and also…
- `cloudresourcemanager.tagBindings.list` - `GET /v3/tagBindings`: Lists the TagBindings for the given Google Cloud resource, as specified with parent.
- `cloudresourcemanager.tagBindings.create` - `POST /v3/tagBindings`: Creates a TagBinding between a TagValue and a Google Cloud resource.
- `cloudresourcemanager.tagKeys.list` - `GET /v3/tagKeys`: Lists all TagKeys for a parent resource.
- `cloudresourcemanager.tagKeys.create` - `POST /v3/tagKeys`: Creates a new TagKey.
- `cloudresourcemanager.tagKeys.getNamespaced` - `GET /v3/tagKeys/namespaced`: Retrieves a TagKey by its namespaced name.
- `cloudresourcemanager.tagValues.list` - `GET /v3/tagValues`: Lists all TagValues for a specific TagKey.
- `cloudresourcemanager.tagValues.create` - `POST /v3/tagValues`: Creates a TagValue as a child of the specified TagKey.
- `cloudresourcemanager.tagValues.getNamespaced` - `GET /v3/tagValues/namespaced`: Retrieves a TagValue by its namespaced name.
- `cloudresourcemanager.tagValues.get` - `GET /v3/{name}`: Retrieves a TagValue.
- `cloudresourcemanager.tagValues.tagHolds.delete` - `DELETE /v3/{name}`: Deletes a TagHold.
- `cloudresourcemanager.tagValues.patch` - `PATCH /v3/{name}`: Updates the attributes of the TagValue resource.
- `cloudresourcemanager.projects.move` - `POST /v3/{name}:move`: Move a project to another place in your resource hierarchy, under a new resource parent.
- `cloudresourcemanager.projects.undelete` - `POST /v3/{name}:undelete`: Restores the project identified by the specified name (for example, projects/415104041262).
- `cloudresourcemanager.tagValues.tagHolds.list` - `GET /v3/{parent}/tagHolds`: Lists TagHolds under a TagValue.
- `cloudresourcemanager.tagValues.tagHolds.create` - `POST /v3/{parent}/tagHolds`: Creates a TagHold.

The remaining three operations are the IAM calls on a TagValue:
`tagValues.getIamPolicy`, `tagValues.setIamPolicy` and
`tagValues.testIamPermissions`, all `POST` on `/v3/{resource}:...`.

## Things to know before you call it

- Path parameters are required. For example `tagValues.get` needs
  `{ name: "tagValues/456" }`, and a missing value throws before any request
  is made.
- Creating and changing resources usually returns an `Operation` (a
  long-running job) rather than the resource itself. Check `done`, then read
  `response` or `error`.
- The MCP tool names replace dots with underscores, for example
  `folders_list` and `tagValues_getIamPolicy`.

## Verify

Run `bun test` inside
`packages/apisguru-apis-googleapis.com-cloudresourcemanager-v3-openapi/`.
