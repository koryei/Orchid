---
name: apisguru-apis-dev-to-1-0-0-openapi
description: Call the Forem API V1 API (version 1.0.0, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-dev.to-1.0.0-openapi. Use when a task mentions Forem API V1, dev.to, or operations such as getArticles, createArticle, getTags.
---

# Forem API V1

<!-- orchid-docs: baseline -->

## When to use this

Use this package when a task needs data from, or changes to, a Forem community such as dev.to.
It saves you from writing HTTP calls by hand: the SDK is typed and has no runtime dependencies,
and the MCP server gives an AI assistant one ready-made tool per operation.

## Trigger phrases

Reach for this package when a request sounds like one of these, and map it to the operation named in brackets.

Reading content:

- "List the latest articles on dev.to" or "show articles tagged typescript" [`getArticles`, `getLatestArticles`]
- "Fetch the article with id 791" or "open the article by username and slug" [`getArticleById`, `getArticleByPath`]
- "Show my drafts" or "list my published posts" [`getUserUnpublishedArticles`, `getUserPublishedArticles`]
- "Read the comments on this article" or "fetch comment 12 with its replies" [`getComments`, `getCommentById`]
- "What tags are popular?" or "which tags do I follow?" [`getTags`, `getFollowedTags`]
- "Who follows me?" or "what is on my reading list?" [`getFollowers`, `getReadinglist`]
- "Get organization devteam's articles" or "its users" [`getOrgArticles`, `getOrgUsers`]
- "Find the profile image for a username" or "list podcast episodes" [`getProfileImage`, `getPodcastEpisodes`]
- "Show articles that contain a video" [`getVideos`]
- "Who am I logged in as?" [`getUserMe`]

Writing content:

- "Publish a new article" or "edit article 791" [`createArticle`, `updateArticle`]
- "Unpublish that article with a note" [`unpublishArticle`]
- "Like this article" or "toggle my reaction on a comment" [`createReaction`, `toggleReaction`]
- "Create a page" or "delete page 3" [`createPage`, `deletePage`]
- "Add a display ad to the sidebar" [`createDisplayAd`]

Moderation (needs an admin or moderator key):

- "Invite a new user by email" [`inviteUser`]
- "Suspend user 5" or "unpublish everything user 5 wrote" [`suspendUser`, `unpublishUser`]

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-dev.to-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id) and `DevToClient` has one method per operation.
2. MCP: the tools live in `packages/apisguru-apis-dev.to-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `MCP_SERVER` is a ready server instance.
3. Base URL: the origin is `https://dev.to`; every operation path starts with `/api`, so calls go to `https://dev.to/api/...`.
4. Authentication: pass `apiKey` to the client and it is sent as the `api-key` header. Public reads work without a key; writes and admin calls need one.

```ts
import { createClient } from "apisguru-apis-dev.to-1.0.0-openapi";

const client = createClient({ apiKey: process.env["DEV_API_KEY"] });
const articles = await client.getArticles({ tag: "typescript" });
```

## Good to know

- Failures throw `ApiError` with `status` and `body`. Retryable statuses (429, 502, 503, 504) are retried for you.
- The full operation table, the options and the safety rules are in [`README.md`](README.md).

## Verify

Run `bun test` inside `packages/apisguru-apis-dev.to-1.0.0-openapi/`.
