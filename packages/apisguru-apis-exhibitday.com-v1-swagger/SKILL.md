---
name: apisguru-apis-exhibitday-com-v1-swagger
description: Call the Test the ExhibitDay API with Swagger API (version v1, 23 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-exhibitday.com-v1-swagger. Use when a task mentions Test the ExhibitDay API with Swagger or operations such as SwaggerGet, events0get, events1post.
---

# Test the ExhibitDay API with Swagger

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Test the ExhibitDay API with Swagger API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-exhibitday.com-v1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-exhibitday.com-v1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.exhibitday.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (23)

- `SwaggerGet` — `GET /api/docs/Swagger`
- `events0get` — `GET /v1/events/`: Retrieve Events
- `events1post` — `POST /v1/events/`: Add an Event
- `events3delete` — `DELETE /v1/events/`: Delete an Event
- `events2patch` — `PATCH /v1/events/`: Update an Event
- `eventsinfo0get` — `GET /v1/events/info`: Retrieve a Single Event by id
- `financialseventcosts0get` — `GET /v1/financials/event_costs`: Retrieve event costs
- `financialsmiscannualexpensecosts0get` — `GET /v1/financials/misc_annual_expense_costs`: Retrieve Miscellaneous Annual Expense Costs
- `referenceseventcosttypes0get` — `GET /v1/references/event_cost_types`: Event Cost Types
- `referenceseventcustomfields0get` — `GET /v1/references/event_custom_fields`: Event Custom Fields
- `referenceseventparticipationtypes0get` — `GET /v1/references/event_participation_types`: Event Participation Types
- `referenceseventtags0get` — `GET /v1/references/event_tags`: Event Tags
- `referencesusersandresources0get` — `GET /v1/references/users_and_resources`: User and Resources
- `tasks0get` — `GET /v1/tasks/`: Retrieve Tasks
- `tasks1post` — `POST /v1/tasks/`: Add a Task
- `tasks3delete` — `DELETE /v1/tasks/`: Delete a Task
- `tasks2patch` — `PATCH /v1/tasks/`: Update a Task
- `taskscomment0get` — `GET /v1/tasks/comment`: Retrieve a Single Task Comment by id
- `taskscomment1post` — `POST /v1/tasks/comment`: Add a Comment to a Task
- `taskscomment3delete` — `DELETE /v1/tasks/comment`: Delete a Task Comment
- `taskscomment2patch` — `PATCH /v1/tasks/comment`: Update a Task Comment
- `taskscomments0get` — `GET /v1/tasks/comments`: Retrieve Task Comments
- `tasksinfo0get` — `GET /v1/tasks/info`: Retrieve a Single Task by id

## Verify

Run `bun test` inside `packages/apisguru-apis-exhibitday.com-v1-swagger/`.
