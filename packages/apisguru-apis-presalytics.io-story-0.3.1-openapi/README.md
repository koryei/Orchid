# Story

<!-- orchid-docs: polished -->

> The main entry point for creating, editing and publishing analytics through the Presalytics API.

The Story API is part of the Presalytics analytics platform. It stores stories (documents with a JSON outline), the collaborators who may read or edit them, viewing sessions with page views, story events and conversation messages.

| | |
|---|---|
| **Package** | `@orchid/apisguru-apis-presalytics.io-story-0.3.1-openapi` |
| **API version** | 0.3.1 |
| **Operations** | 42 |
| **Base URL** | `https://api.presalytics.io/story` (the OpenAPI server path is `/story`) |
| **Authentication** | HTTP Bearer token (`jwt`) |

## What is in this package

Orchid generated this package from the OpenAPI document `specs/valid/apisguru-apis-presalytics.io-story-0.3.1-openapi.json`. An OpenAPI document is a machine-readable description of a web API. The package gives you two ways to call the same API:

- `src/client.ts` - the SDK (software development kit): a typed TypeScript client with no runtime dependencies, built only on web standards (`fetch`, `URL`, `Headers`, `FormData`, `AbortController`). It exports the `OrchidClient` class, the `createClient` helper, `SDK_ENDPOINTS` (one entry per operation, 42 in total), `ApiError` and the TypeScript types for the API models.
- `src/mcp.ts` - a Model Context Protocol (MCP) server. MCP is a standard way for an AI assistant to call outside tools. It exports `MCP_TOOLS` (one tool per operation, each with a strict Zod input schema), `createMcpTools`, `MCP_SERVER` and `createMcpServer`. Zod is a TypeScript schema library: it is the only dependency of the package and is used only here.
- `src/index.ts` - re-exports the client, the MCP server, the hardened client helpers and the security helpers.
- `test/sdk.test.ts` - tests against a mock HTTP server: the endpoint manifest, SDK methods, retries, aborts, header injection and MCP tool handlers. They never call the live API.

## Quick start

Create a client with the JWT (JSON Web Token) you use for Presalytics:

```ts
import { ApiError, createClient } from "@orchid/apisguru-apis-presalytics.io-story-0.3.1-openapi";

const client = createClient({ token: process.env.STORY_TOKEN });

// 1. List the stories this token can see (GET /).
const stories = await client.getStories({ include_outline: false });

// 2. Read one story with its collaborators and sessions (GET /{id}).
const storyId = stories[0]?.id;
if (storyId === undefined) throw new Error("This user has no stories yet");
const story = await client.getStory(storyId, { full: true });

// 3. Read the outline and save an edited copy (GET and POST /{id}/outline).
const outline = await client.getStoryOutline(storyId);
await client.postStoryOutline(storyId, outline);

// 4. Open a viewing session and record a page view
//    (POST /{id}/sessions and POST /sessions/{session_id}/views).
const session = await client.createStorySession(storyId, { host: "example.com" });
if (session.id !== undefined) {
  await client.createSessionView(session.id, {
    pageNumber: 1,
    startTime: new Date().toISOString(),
    endTime: new Date().toISOString(),
  });
}

// 5. Probe a permission: it resolves when granted and throws ApiError(403) when not
//    (GET /{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}).
const userId = story.collaborators?.[0]?.user_id;
if (userId !== undefined) {
  try {
    await client.checkStoryAuthorization(storyId, userId, "editor");
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 403)) throw error;
  }
}
```

`createClient` takes the same options as `new OrchidClient`: `baseUrl`, `token`, `headers`, `timeoutMs` (default 15,000), `maxRetries` (default 2), `baseDelayMs` and `fetch` (to plug in another HTTP implementation or a test double).

Models are exported as TypeScript types too, for example `Story`, `StoryCollaborator`, `Session`, `View`, `Event`, `Message` and `PermissionType`.

## Errors and retries

A response that is not 2xx throws `ApiError`, which carries `status` and `body`. The client retries 429, 502, 503 and 504 responses up to `maxRetries` times, honouring a numeric `Retry-After` header (capped at 2 seconds) or a linear backoff. Network failures are retried as well. The bearer token is removed from every error message before it is thrown.

## Operations (40 of 42 shown)

| Method | Path | Operation | What it does |
|---|---|---|---|
| `GET` | `/` | `story_get` | Story: Get List of User Stories |
| `POST` | `/` | `story_post` | Story: Upload |
| `POST` | `/cache` | `cache_post` | Cache: Store Subdocument |
| `GET` | `/cache/{nonce}` | `cache_nonce_get` | Cache: Get Subdocument |
| `POST` | `/collaborators` | `collaborators_post` | Collborators: Bulk Update (Admin Only) |
| `GET` | `/environment/` | `get_environment` | Environment: Get |
| `POST` | `/file` | `story_post_file` | Story: Upload a File |
| `POST` | `/file/json` | `story_post_file_json` | Story: Upload a File (base64) |
| `GET` | `/no_tags_spec` | `spec_no_tags` | Specification: No tags |
| `GET` | `/outline-schema/{schema_version}/story-outline.json` | `story_outline_schema` | Story Outline Schema |
| `GET` | `/permission_types` | `story_permission_types_get` | Permissions: List Permission Types |
| `GET` | `/sessions/{session_id}` | `session_id_get` | Sessions: Get |
| `DELETE` | `/sessions/{session_id}` | `session_id_delete` | Sessions: Delete by Id |
| `GET` | `/sessions/{session_id}/views` | `sessions_id_views_get` | Views: List Session Views |
| `POST` | `/sessions/{session_id}/views` | `sessions_id_views_post` | Views: Create A Session View |
| `GET` | `/views/{view_id}` | `views_id_get` | Views: Get View |
| `DELETE` | `/views/{view_id}` | `views_id_delete` | Views: Delete by Id |
| `GET` | `/{id}` | `story_id_get` | Story: Get by Id |
| `PUT` | `/{id}` | `story_id_put` | Story: Modify |
| `DELETE` | `/{id}` | `story_id_delete` | Story: Delete by Id |
| `GET` | `/{id}/analytics` | `story_id_analytics` | Story: View Analytics |
| `GET` | `/{id}/collaborators` | `story_id_collaborators_get` | Story Collaborators: List |
| `POST` | `/{id}/collaborators` | `story_id_collaborators_post` | Story Collaborators: Add New User |
| `GET` | `/{id}/collaborators/authorize/{story_collaborator_userid}/{permissiontype}` | `story_id_collaborators_userid_permissiontype_get` | Permissions: Story Authorization for a User |
| `POST` | `/{id}/collaborators/inactive` | `story_id_collaborators_inactive_post` | Story Collaborators: Edit Inactive User Permission |
| `GET` | `/{id}/collaborators/{story_collaborator_userid}` | `story_id_collaborators_userid_get` | Story Collaborators: Access Permissions |
| `PUT` | `/{id}/collaborators/{story_collaborator_userid}` | `story_id_collaborators_userid_put` | Story Collaborators: Edit Access Rights |
| `DELETE` | `/{id}/collaborators/{story_collaborator_userid}` | `story_id_collaborators_userid_delete` | Story Collaborators: Remove User |
| `GET` | `/{id}/events` | `story_id_events_get` | Events: List Events |
| `POST` | `/{id}/events` | `story_id_events_post` | Events: Manage Events |
| `POST` | `/{id}/file` | `story_id_file_post` | Story: Upload a File To Existing Story |
| `GET` | `/{id}/file/{ooxml_automation_id}` | `story_id_file_ooxmlautomationid_get` | Story: Download Updated File |
| `DELETE` | `/{id}/file/{ooxml_automation_id}` | `story_id_file_ooxmlautomationid_delete` | Story: Delete Subdocument |
| `GET` | `/{id}/messages` | `story_id_messages_get` | Conversation: List Conversation Messages |
| `POST` | `/{id}/messages` | `story_id_messages_post` | Conversation: Send a Message |
| `GET` | `/{id}/outline` | `story_id_outline_get` | Story: Get Story Outline |
| `POST` | `/{id}/outline` | `story_id_outline_post` | Story: Post Story Outline |
| `GET` | `/{id}/public/` | `story_id_public` | Story: Public Link to Story Reveal.js Document |
| `GET` | `/{id}/reveal` | `story_id_reveal` | Story: Get Story at Reveal.js Document |
| `GET` | `/{id}/sessions` | `story_id_sessions_get` | Sessions: List Story Sessions |

The remaining 2 operations - `POST /{id}/sessions` (`story_id_session_post`) and `GET /{id}/status` (`story_id_status_get`) - are listed in `SDK_ENDPOINTS` in `src/client.ts` and in `MCP_TOOLS` in `src/mcp.ts`.

## Check it yourself

From this folder run `bun test` for the tests and `tsc --noEmit` for the strict type check. The same checks run for every package before Orchid accepts it.

See also: [`SKILL.md`](SKILL.md) (a short guide written for AI assistants) and the [package catalog](../../CATALOG.md).
