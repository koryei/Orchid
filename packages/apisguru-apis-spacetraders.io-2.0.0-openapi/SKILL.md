---
name: apisguru-apis-spacetraders-io-2-0-0-openapi
description: Call the SpaceTraders API API (version 2.0.0, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-spacetraders.io-2.0.0-openapi. Use when a task mentions SpaceTraders API or operations such as get-factions, get-faction, get-my-agent.
---

# SpaceTraders API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the SpaceTraders API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-spacetraders.io-2.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-spacetraders.io-2.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.spacetraders.io/v2`.
4. Authentication: HTTP Bearer (`AgentToken`).

## Operations (25 of 40 shown)

- `get-factions` — `GET /factions`: List Factions
- `get-faction` — `GET /factions/{factionSymbol}`: Get Faction
- `get-my-agent` — `GET /my/agent`: My Agent Details
- `get-contracts` — `GET /my/contracts`: List Contracts
- `get-contract` — `GET /my/contracts/{contractId}`: Get Contract
- `accept-contract` — `POST /my/contracts/{contractId}/accept`: Accept Contract
- `deliver-contract` — `POST /my/contracts/{contractId}/deliver`: Deliver Contract
- `fulfill-contract` — `POST /my/contracts/{contractId}/fulfill`: Fulfill Contract
- `get-my-ships` — `GET /my/ships`: List Ships
- `purchase-ship` — `POST /my/ships`: Purchase Ship
- `get-my-ship` — `GET /my/ships/{shipSymbol}`: Get Ship
- `get-my-ship-cargo` — `GET /my/ships/{shipSymbol}/cargo`: Get Ship Cargo
- `create-chart` — `POST /my/ships/{shipSymbol}/chart`: Create Chart
- `get-ship-cooldown` — `GET /my/ships/{shipSymbol}/cooldown`: Get Ship Cooldown
- `dock-ship` — `POST /my/ships/{shipSymbol}/dock`: Dock Ship
- `extract-resources` — `POST /my/ships/{shipSymbol}/extract`: Extract Resources
- `jettison` — `POST /my/ships/{shipSymbol}/jettison`: Jettison Cargo
- `jump-ship` — `POST /my/ships/{shipSymbol}/jump`: Jump Ship
- `get-ship-nav` — `GET /my/ships/{shipSymbol}/nav`: Get Ship Nav
- `patch-ship-nav` — `PATCH /my/ships/{shipSymbol}/nav`: Patch Ship Nav
- `navigate-ship` — `POST /my/ships/{shipSymbol}/navigate`: Navigate Ship
- `orbit-ship` — `POST /my/ships/{shipSymbol}/orbit`: Orbit Ship
- `purchase-cargo` — `POST /my/ships/{shipSymbol}/purchase`: Purchase Cargo
- `ship-refine` — `POST /my/ships/{shipSymbol}/refine`: Ship Refine
- `refuel-ship` — `POST /my/ships/{shipSymbol}/refuel`: Refuel Ship

## Verify

Run `bun test` inside `packages/apisguru-apis-spacetraders.io-2.0.0-openapi/`.
