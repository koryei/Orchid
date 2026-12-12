---
name: apisguru-apis-vestorly-com-1-0-0-swagger
description: Call the Vestorly API API (version 1.0.0, 51 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-vestorly.com-1.0.0-swagger. Use when a task mentions Vestorly API or operations such as findAdvisorByID, findArticlePhrases, findArticles.
---

# Vestorly API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Vestorly API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-vestorly.com-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-vestorly.com-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://staging.vestorly.com/api/v2`.
4. Authentication: OAuth 2.0 (`accesstoken`).

## Operations (25 of 51 shown)

- `findAdvisorByID` — `GET /advisors/{id}`: Returns a single advisor given their ID
- `findArticlePhrases` — `GET /article_phrases`: Returns phrases used in Categories
- `findArticles` — `GET /articles`: Returns all articles
- `findArticleByID` — `GET /articles/{id}`: Returns a single article
- `findCustomFeedFilters` — `GET /custom_feed_filters`: Returns all Categorie's filters
- `createCustomFeedFilter` — `POST /custom_feed_filters`: Creates a new Category filter
- `findCustomFeedFilterByID` — `GET /custom_feed_filters/{id}`: Returns a single Category's filter
- `updateCustomFeedFilterById` — `PUT /custom_feed_filters/{id}`: Updates a Category Feed Filter
- `deleteCustomFeedFilter` — `DELETE /custom_feed_filters/{id}`: Deletes the Category's filter
- `findCustomFeeds` — `GET /custom_feeds`: Returns all Categories
- `createCustomFeed` — `POST /custom_feeds`: Creates a new Category
- `findCustomFeedByID` — `GET /custom_feeds/{id}`: Returns a single Category
- `updateCategoryById` — `PUT /custom_feeds/{id}`: Updates a Category
- `deleteCustomFeed` — `DELETE /custom_feeds/{id}`: Deletes a new Category
- `findCustomFeedArticles` — `GET /custom_feeds/{id}/articles`: Returns Articles by Category
- `duplicateCustomFeed` — `POST /custom_feeds/{id}/duplicates`: Duplicates Category
- `findEvents` — `GET /events`: Returns all events
- `createEvent` — `POST /events`: Creates a new event in the system
- `findEventByID` — `GET /events/{id}`: Returns a single event if the user has access
- `findGroups` — `GET /groups`: Returns all groups
- `createGroup` — `POST /groups`: Creates a new Group
- `findGroupByID` — `GET /groups/{id}`: Returns a single group if user has access
- `updateGroupById` — `PUT /groups/{id}`: Updates a Group
- `deleteGroup` — `DELETE /groups/{id}`: Deletes a Group
- `findMemberEvents` — `GET /member_events`: Returns all MemberEvents

## Verify

Run `bun test` inside `packages/apisguru-apis-vestorly.com-1.0.0-swagger/`.
