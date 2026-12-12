---
name: apisguru-apis-trello-com-1-0-openapi
description: Call the Trello API (version 1.0, 324 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-trello.com-1.0-openapi. Use when a task mentions Trello or operations such as getActionsByIdAction, updateActionsByIdAction, deleteActionsByIdAction.
---

# Trello

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Trello API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-trello.com-1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-trello.com-1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://trello.com/1`.
4. Authentication: API key (`apikey`), API key (`apitoken`).

## Operations (25 of 324 shown)

- `getActionsByIdAction` — `GET /actions/{idAction}`: getActionsByIdAction()
- `updateActionsByIdAction` — `PUT /actions/{idAction}`: updateActionsByIdAction()
- `deleteActionsByIdAction` — `DELETE /actions/{idAction}`: deleteActionsByIdAction()
- `getActionsBoardByIdAction` — `GET /actions/{idAction}/board`: getActionsBoardByIdAction()
- `getActionsBoardByIdActionByField` — `GET /actions/{idAction}/board/{field}`: getActionsBoardByIdActionByField()
- `getActionsCardByIdAction` — `GET /actions/{idAction}/card`: getActionsCardByIdAction()
- `getActionsCardByIdActionByField` — `GET /actions/{idAction}/card/{field}`: getActionsCardByIdActionByField()
- `getActionsDisplayByIdAction` — `GET /actions/{idAction}/display`: getActionsDisplayByIdAction()
- `getActionsEntitiesByIdAction` — `GET /actions/{idAction}/entities`: getActionsEntitiesByIdAction()
- `getActionsListByIdAction` — `GET /actions/{idAction}/list`: getActionsListByIdAction()
- `getActionsListByIdActionByField` — `GET /actions/{idAction}/list/{field}`: getActionsListByIdActionByField()
- `getActionsMemberByIdAction` — `GET /actions/{idAction}/member`: getActionsMemberByIdAction()
- `getActionsMemberByIdActionByField` — `GET /actions/{idAction}/member/{field}`: getActionsMemberByIdActionByField()
- `getActionsMemberCreatorByIdAction` — `GET /actions/{idAction}/memberCreator`: getActionsMemberCreatorByIdAction()
- `getActionsMemberCreatorByIdActionByField` — `GET /actions/{idAction}/memberCreator/{field}`: getActionsMemberCreatorByIdActionByField()
- `getActionsOrganizationByIdAction` — `GET /actions/{idAction}/organization`: getActionsOrganizationByIdAction()
- `getActionsOrganizationByIdActionByField` — `GET /actions/{idAction}/organization/{field}`: getActionsOrganizationByIdActionByField()
- `updateActionsTextByIdAction` — `PUT /actions/{idAction}/text`: updateActionsTextByIdAction()
- `getActionsByIdActionByField` — `GET /actions/{idAction}/{field}`: getActionsByIdActionByField()
- `getBatch` — `GET /batch`: getBatch()
- `addBoards` — `POST /boards`: addBoards()
- `getBoardsByIdBoard` — `GET /boards/{idBoard}`: getBoardsByIdBoard()
- `updateBoardsByIdBoard` — `PUT /boards/{idBoard}`: updateBoardsByIdBoard()
- `getBoardsActionsByIdBoard` — `GET /boards/{idBoard}/actions`: getBoardsActionsByIdBoard()
- `getBoardsBoardStarsByIdBoard` — `GET /boards/{idBoard}/boardStars`: getBoardsBoardStarsByIdBoard()

## Verify

Run `bun test` inside `packages/apisguru-apis-trello.com-1.0-openapi/`.
