---
name: apisguru-apis-twitter-com-current-2-62-openapi
description: Call the Twitter API v2 API (version 2.62, 80 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-twitter.com-current-2.62-openapi. Use when a task mentions Twitter API v2 or operations such as listBatchComplianceJobs, createBatchComplianceJob, getBatchComplianceJob.
---

# Twitter API v2

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Twitter API v2 API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-twitter.com-current-2.62-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-twitter.com-current-2.62-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.twitter.com`.
4. Authentication: HTTP Bearer (`BearerToken`), OAuth 2.0 (`OAuth2UserToken`), HTTP Oauth (`UserToken`).

## Operations (25 of 80 shown)

- `listBatchComplianceJobs` — `GET /2/compliance/jobs`: List Compliance Jobs
- `createBatchComplianceJob` — `POST /2/compliance/jobs`: Create compliance job
- `getBatchComplianceJob` — `GET /2/compliance/jobs/{id}`: Get Compliance Job
- `dmConversationIdCreate` — `POST /2/dm_conversations`: Create a new DM Conversation
- `getDmConversationsWithParticipantIdDmEvents` — `GET /2/dm_conversations/with/{participant_id}/dm_events`: Get DM Events for a DM Conversation
- `dmConversationWithUserEventIdCreate` — `POST /2/dm_conversations/with/{participant_id}/messages`: Send a new message to a user
- `dmConversationByIdEventIdCreate` — `POST /2/dm_conversations/{dm_conversation_id}/messages`: Send a new message to a DM Conversation
- `getDmConversationsIdDmEvents` — `GET /2/dm_conversations/{id}/dm_events`: Get DM Events for a DM Conversation
- `getDmEvents` — `GET /2/dm_events`: Get recent DM Events
- `listIdCreate` — `POST /2/lists`: Create List
- `listIdGet` — `GET /2/lists/{id}`: List lookup by List ID.
- `listIdUpdate` — `PUT /2/lists/{id}`: Update List.
- `listIdDelete` — `DELETE /2/lists/{id}`: Delete List
- `listGetFollowers` — `GET /2/lists/{id}/followers`: Returns User objects that follow a List by the provided List ID
- `listGetMembers` — `GET /2/lists/{id}/members`: Returns User objects that are members of a List by the provided List ID.
- `listAddMember` — `POST /2/lists/{id}/members`: Add a List member
- `listRemoveMember` — `DELETE /2/lists/{id}/members/{user_id}`: Remove a List member
- `listsIdTweets` — `GET /2/lists/{id}/tweets`: List Tweets timeline by List ID.
- `getOpenApiSpec` — `GET /2/openapi.json`: Returns the OpenAPI Specification document.
- `findSpacesByIds` — `GET /2/spaces`: Space lookup up Space IDs
- `findSpacesByCreatorIds` — `GET /2/spaces/by/creator_ids`: Space lookup by their creators
- `searchSpaces` — `GET /2/spaces/search`: Search for Spaces
- `findSpaceById` — `GET /2/spaces/{id}`: Space lookup by Space ID
- `spaceBuyers` — `GET /2/spaces/{id}/buyers`: Retrieve the list of Users who purchased a ticket to the given space
- `spaceTweets` — `GET /2/spaces/{id}/tweets`: Retrieve Tweets from a Space.

## Verify

Run `bun test` inside `packages/apisguru-apis-twitter.com-current-2.62-openapi/`.
