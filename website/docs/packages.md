---
title: "Inside a package"
description: "What a generated Orchid package contains and how its SDK client, MCP server and tests fit together."
---

One package in Orchid covers one web API. Packages live under `packages/<slug>/`, where the slug comes from the API's name, host and version. This page walks through the sample package `packages/apisguru-apis-klarna.com-openai-v0-openapi/`, which covers one operation of the Klarna product API.

The code and documents in this repository were produced by AI agents and checked by machines. They were not all reviewed by a person, so read a package before you rely on it. See [the experiment note](docs/EXPERIMENT.md) for what was verified and what was not.

## What a package holds

A finished package has:

- `src/client.ts` — the SDK (software development kit), a TypeScript client library with one method per endpoint, and its endpoint table `SDK_ENDPOINTS`.
- `src/mcp.ts` — the MCP server (Model Context Protocol, a small tool interface that lets AI assistants call the API), with its tool table `MCP_TOOLS`.
- `src/index.ts` — the public entry point, which re-exports both.
- `test/` — the test suite, including mock-server tests and, in later waves, hostile-input tests.
- `bench/bench.ts` — the benchmark, in packages that reached the speed wave.
- `package.json`, `README.md` and `SKILL.md` — the package metadata and two short documents, one for people and one for AI assistants.

Shared helpers live in `packages/core/` and are imported as `@factory/core`, so each package can stay short.

## The SDK client

The client uses only web standards: `fetch`, `URL`, `Headers` and `AbortController`. Nothing extra has to be installed to call it.

Its endpoint table has one row per OpenAPI operation. In the sample package:

```ts
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/public/openai/v0/products", operationId: "productsUsingGET" },
];
```

`EndpointSpec` is the type of one row: a method, a path and an operation id. The `OrchidClient` class holds the base URL, extra headers, a timeout, a retry count and an injectable `fetch`. Its constructor accepts `ClientOptions`, which includes `baseUrl`, `headers`, `timeoutMs`, `maxRetries`, `baseDelayMs` and `fetch`.

Every call goes through one private `request` method. It:

- builds the URL and adds query values,
- aborts the request if the per-call timeout fires, using an `AbortController`,
- retries `429`, `502`, `503` and `504` responses, honouring a `Retry-After` header when one is present,
- throws an `ApiError` for a non-2xx response, carrying the HTTP status and the parsed body.

`buildUrl` is deliberately strict. It refuses anything that is not `http:` or `https:` and refuses a URL whose origin does not match the configured base, which is the package's defence against being pointed at another host.

The sample package's one SDK method is `products`, which takes a required query `q` and optional `size` and `budget`:

```ts
const client = new OrchidClient();
const { products } = await client.products({ q: "sunglasses", size: 3 });
```

## The MCP server

The MCP server is the same API exposed as tools for an AI assistant. It is the only part of a package allowed to depend on `zod`.

An `McpTool` describes one tool: a `name`, a `description`, the `method` and `path` it maps to, the `operationId`, a strict Zod `inputSchema` and a `handler`. The sample package's tool is `search_products`, bound to `GET /public/openai/v0/products`.

Each handler validates its input with the schema, then calls the SDK. A validation error or an HTTP failure is returned as a tool result with `isError: true` and a text message, not thrown out of the server. The schema in the sample uses `.strict()`, so an unknown field is rejected rather than ignored.

`MCP_TOOLS` is the catalogue of tools for a default client, and `MCP_SERVER` is a ready-made server object with `listTools()` and `callTool(name, input)`.

## The entry point

`src/index.ts` is the only file a consumer needs. It re-exports the client surface (`OrchidClient`, `SDK_ENDPOINTS`, `createClient`, `ApiError` and the types) and the MCP surface (`MCP_TOOLS`, `MCP_SERVER`, `createMcpServer`, `createMcpTools` and the tool types).

## The package metadata

`package.json` marks the package private, sets `"type": "module"`, points `main` and `types` at `./src/index.ts`, and defines two scripts:

```json
"test": "bun test",
"typecheck": "tsc --noEmit"
```

Its one dependency is `zod`, used by the MCP server.

## The tests

`test/sdk.test.ts` runs the SDK and the MCP server against a fake `fetch`, not a real network. A small `mockFetch` helper records every call's URL, method and headers, so a test can assert on what was sent as well as on what came back.

The sample tests check, among other things, that:

- `SDK_ENDPOINTS` covers exactly the operations of the OpenAPI document,
- the SDK method calls the right path and forwards query parameters,
- an empty required query is rejected before any request is made,
- a `429` is retried and a `503` becomes an `ApiError` once retries run out,
- a `400` is not retried,
- malformed JSON on a successful response is reported,
- a caller's `AbortSignal` stops the request,
- a non-http base URL is refused.

The MCP tests check that every tool has a strict schema and a handler, that an unknown field or an empty input fails validation, that a handler really calls the SDK, and that unknown tool names return an error result.

## The two documents

`README.md` is for people: what the API is, a table of operations, and how to run the tests. `SKILL.md` is for AI assistants: YAML front matter with `name` and `description`, when to use the package, and the operations it exposes.

A marker line records how far the docs have been checked. `<!-- orchid-docs: baseline -->` means they were generated from the OpenAPI document. `<!-- orchid-docs: polished -->` means a later pass edited and re-checked them. Neither marker is placeholder text.

## Waves

Packages climb through waves, and a later wave runs only on a package that passed the earlier ones: `sdk-mcp`, then `chaos-tests`, `bundle-opt`, `loc-purge`, `sub5kb`, `bench-5x` and `redteam`. A hard specification or a gate that cannot honestly be met leaves a package at the last wave it passed. The rules for each wave are in [AGENTS.md](AGENTS.md).

## Checking a package yourself

From inside a package folder:

```bash
bun test
npx tsc --noEmit
```

To run the full acceptance gate for one package and one wave, from the repository root:

```bash
node scripts/verify_milestone.mjs --pkg <slug> --milestone sdk-mcp --spec specs/valid/<slug>.json
```

See [the repository map](docs/REPO_MAP.md) for where everything else lives.
