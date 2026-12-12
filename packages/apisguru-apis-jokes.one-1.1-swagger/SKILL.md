---
name: apisguru-apis-jokes-one-1-1-swagger
description: Call the Jokes One API API (version 1.1, 12 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-jokes.one-1.1-swagger. Use when a task mentions Jokes One API or operations such as GET /jod, GET /jod/categories, GET /joke.
---

# Jokes One API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Jokes One API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-jokes.one-1.1-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-jokes.one-1.1-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.jokes.one`.
4. Authentication: API key (`X-JokesOne-Api-Secret`).

## Operations (12)

- `GET /jod`: Gets Joke of the Day.
- `GET /jod/categories`: Gets a list of Joke of the Day Categories.
- `GET /joke`: Gets a Joke with a given id.
- `PUT /joke`: Add a new joke to your private collection.
- `DELETE /joke`: Delete a joke.
- `PATCH /joke`: Update a joke
- `GET /joke/categories/search`: Gets a list of Joke Categories, based on a query term.
- `GET /joke/list`: Get the list of jokes in your private collection.
- `GET /joke/random`: Gets a Random Joke.
- `GET /joke/search`: Search for a Joke in Jokes One platform.
- `POST /joke/tags/add`: Add a tag to a given Joke.
- `POST /joke/tags/remove`: Remove a tag from a given joke.

## Verify

Run `bun test` inside `packages/apisguru-apis-jokes.one-1.1-swagger/`.
