---
name: apisguru-apis-googleapis-com-cloudresourcemanager-v1-openapi
description: Call the Cloud Resource Manager API (version v1, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi. Use when a task mentions Google Cloud projects, organizations, liens or organization policies, or operations such as cloudresourcemanager.projects.list, cloudresourcemanager.projects.getIamPolicy, cloudresourcemanager.organizations.search.
---

# Cloud Resource Manager API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task is about the Google Cloud resource hierarchy and you want a
typed client or ready-made MCP tools instead of writing HTTP calls by hand. Typical trigger
phrases:

- "list my Google Cloud projects" or "find projects in a folder" → `projects_list` /
  `projectsList` (`GET /v1/projects`, with `filter` such as `parent.type:folder parent.id:123`).
- "create a project" → `projects_create` / `projectsCreate` (`POST /v1/projects`).
- "get / rename / delete project X" → `projects_get`, `projects_update`, `projects_delete`
  (`/v1/projects/{projectId}`).
- "restore a deleted project" → `projects_undelete` (`POST /v1/projects/{projectId}:undelete`).
- "where does this project sit in the hierarchy" → `projects_get_ancestry`
  (`POST /v1/projects/{projectId}:getAncestry`).
- "who can access this project" / "grant a role on a project" / "can I do X on this
  project" → `projects_get_iam_policy`, `projects_set_iam_policy`,
  `projects_test_iam_permissions` (`/v1/projects/{resource}:...`).
- "who can access this organization" → `organizations_get_iam_policy`,
  `organizations_set_iam_policy`, `organizations_test_iam_permissions`
  (`/v1/{resource}:...`).
- "find my organizations" / "fetch organization 1234" → `organizations_search`,
  `organizations_get` (`POST /v1/organizations:search`, `GET /v1/{name}`).
- "put a hold on this project" / "list or remove holds" → `liens_list`, `liens_create`,
  `liens_delete` (a Lien is a block on deleting or changing a resource).
- "which organization policies apply here" / "change an organization policy" →
  `projects_get_org_policy`, `projects_get_effective_org_policy`,
  `projects_list_org_policies`, `projects_set_org_policy`, `projects_clear_org_policy`,
  `projects_list_available_org_policy_constraints`.

Do not use it for Google Cloud services other than resource containers (for example Compute
Engine or Storage); those have their own APIs.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi/src/client.ts`.
   `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi/src/mcp.ts`.
   `MCP_TOOLS` has one tool per operation with a strict input schema; `MCP_SERVER` is a ready
   instance. Tool names replace dots with underscores, for example `projects_list`.
3. Base URL: `https://cloudresourcemanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2` implicit, `Oauth2c` authorization code). Pass the token
   as `accessToken` to `CloudResourceManagerClient`.

```ts
import { CloudResourceManagerClient } from "@orchid/apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi";

const client = new CloudResourceManagerClient({ accessToken: "<your OAuth access token>" });
const page = await client.projectsList({ pageSize: 10 });
```

## Operations (24)

- `cloudresourcemanager.liens.list` — `GET /v1/liens`: List all Liens applied to the `parent` resource.
- `cloudresourcemanager.liens.create` — `POST /v1/liens`: Create a Lien which applies to the resource denoted by the `parent` field.
- `cloudresourcemanager.organizations.search` — `POST /v1/organizations:search`: Search Organization resources visible to the user and matching a filter.
- `cloudresourcemanager.projects.list` — `GET /v1/projects`: List Projects the caller can read and that match a filter.
- `cloudresourcemanager.projects.create` — `POST /v1/projects`: Request that a new Project be created. Returns an Operation.
- `cloudresourcemanager.projects.get` — `GET /v1/projects/{projectId}`: Retrieve the Project identified by `projectId`.
- `cloudresourcemanager.projects.update` — `PUT /v1/projects/{projectId}`: Update the attributes of the Project identified by `projectId`.
- `cloudresourcemanager.projects.delete` — `DELETE /v1/projects/{projectId}`: Mark the Project identified by `projectId` for deletion.
- `cloudresourcemanager.projects.getAncestry` — `POST /v1/projects/{projectId}:getAncestry`: Get the ancestors of a Project in the resource hierarchy.
- `cloudresourcemanager.projects.undelete` — `POST /v1/projects/{projectId}:undelete`: Restore a Project whose lifecycle state is `DELETE_REQUESTED`.
- `cloudresourcemanager.projects.getIamPolicy` — `POST /v1/projects/{resource}:getIamPolicy`: Return the IAM access control policy of a Project.
- `cloudresourcemanager.projects.setIamPolicy` — `POST /v1/projects/{resource}:setIamPolicy`: Replace the IAM access control policy of a Project.
- `cloudresourcemanager.projects.testIamPermissions` — `POST /v1/projects/{resource}:testIamPermissions`: Return the permissions the caller has on a Project.
- `cloudresourcemanager.organizations.get` — `GET /v1/{name}`: Fetch an Organization resource by resource name.
- `cloudresourcemanager.liens.delete` — `DELETE /v1/{name}`: Delete a Lien by name.
- `cloudresourcemanager.projects.clearOrgPolicy` — `POST /v1/{resource}:clearOrgPolicy`: Clear an organization Policy from a resource.
- `cloudresourcemanager.projects.getEffectiveOrgPolicy` — `POST /v1/{resource}:getEffectiveOrgPolicy`: Get the effective Policy after merging the resource hierarchy.
- `cloudresourcemanager.organizations.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Get the access control policy of an Organization.
- `cloudresourcemanager.projects.getOrgPolicy` — `POST /v1/{resource}:getOrgPolicy`: Get a Policy set on a resource.
- `cloudresourcemanager.projects.listAvailableOrgPolicyConstraints` — `POST /v1/{resource}:listAvailableOrgPolicyConstraints`: List Constraints that could be applied to a resource.
- `cloudresourcemanager.projects.listOrgPolicies` — `POST /v1/{resource}:listOrgPolicies`: List all Policies set for a resource.
- `cloudresourcemanager.organizations.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Replace the access control policy of an Organization.
- `cloudresourcemanager.projects.setOrgPolicy` — `POST /v1/{resource}:setOrgPolicy`: Update a Policy on a resource.
- `cloudresourcemanager.organizations.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Return the permissions the caller has on an Organization.

## Cautions

- `setIamPolicy` replaces the whole policy. Read it first, change it, then write it back with
  the `etag` you read.
- `projects_delete` only marks a project for deletion (`ACTIVE` → `DELETE_REQUESTED`); the
  actual deletion happens later.
- Tool inputs are validated. A path value such as `../secret` is refused before any request
  is made.
- Errors come back as `ApiError` (SDK) or as a result with `isError: true` (MCP).

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudresourcemanager-v1-openapi/`.
