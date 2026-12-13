---
name: apisguru-apis-amazonaws-com-simspaceweaver-2022-10-28-openapi
description: Call the AWS SimSpace Weaver API (version 2022-10-28, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-simspaceweaver-2022-10-28-openapi. Use when a task mentions AWS SimSpace Weaver or operations such as CreateSnapshot, DeleteApp, DeleteSimulation.
---

# AWS SimSpace Weaver

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS SimSpace Weaver API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-simspaceweaver-2022-10-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-simspaceweaver-2022-10-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://simspaceweaver.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (16)

- `CreateSnapshot` — `POST /createsnapshot`: Creates a snapshot of the specified simulation.
- `DeleteApp` — `DELETE /deleteapp#app&domain&simulation`: Deletes the instance of the given custom app.
- `DeleteSimulation` — `DELETE /deletesimulation#simulation`: Deletes all SimSpace Weaver resources assigned to the given simulation.
- `DescribeApp` — `GET /describeapp#app&domain&simulation`: Returns the state of the given custom app.
- `DescribeSimulation` — `GET /describesimulation#simulation`: Returns the current state of the given simulation.
- `ListApps` — `GET /listapps#simulation`: Lists all custom apps or service apps for the given simulation and domain.
- `ListSimulations` — `GET /listsimulations`: Lists the SimSpace Weaver simulations in the Amazon Web Services account used to make the API call.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Lists all tags on a SimSpace Weaver resource.
- `TagResource` — `POST /tags/{ResourceArn}`: Adds tags to a SimSpace Weaver resource.
- `StartApp` — `POST /startapp`: Starts a custom app with the configuration specified in the simulation schema.
- `StartClock` — `POST /startclock`: Starts the simulation clock.
- `StartSimulation` — `POST /startsimulation`: Starts a simulation with the given name.
- `StopApp` — `POST /stopapp`: Stops the given custom app and shuts down all of its allocated compute resources.
- `StopClock` — `POST /stopclock`: Stops the simulation clock.
- `StopSimulation` — `POST /stopsimulation`: Stops the given simulation.
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes tags from a SimSpace Weaver resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-simspaceweaver-2022-10-28-openapi/`.
