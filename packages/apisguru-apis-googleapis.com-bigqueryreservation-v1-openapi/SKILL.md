---
name: apisguru-apis-googleapis-com-bigqueryreservation-v1-openapi
description: Call the BigQuery Reservation API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-bigqueryreservation-v1-openapi. Use when a task mentions BigQuery Reservation API or operations such as bigqueryreservation.projects.locations.reservations.get, bigqueryreservation.projects.locations.reservations.assignments.delete, bigqueryreservation.projects.locations.reservations.assignments.patch.
---

# BigQuery Reservation API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the BigQuery Reservation API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-bigqueryreservation-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-bigqueryreservation-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://bigqueryreservation.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `bigqueryreservation.projects.locations.reservations.get` — `GET /v1/{name}`: Returns information about the reservation.
- `bigqueryreservation.projects.locations.reservations.assignments.delete` — `DELETE /v1/{name}`: Deletes a assignment.
- `bigqueryreservation.projects.locations.reservations.assignments.patch` — `PATCH /v1/{name}`: Updates an existing assignment.
- `bigqueryreservation.projects.locations.reservations.assignments.move` — `POST /v1/{name}:move`: Moves an assignment under a new reservation.
- `bigqueryreservation.projects.locations.capacityCommitments.split` — `POST /v1/{name}:split`: Splits capacity commitment to two commitments of the same plan and commitmentendtime.
- `bigqueryreservation.projects.locations.reservations.assignments.list` — `GET /v1/{parent}/assignments`: Lists assignments.
- `bigqueryreservation.projects.locations.reservations.assignments.create` — `POST /v1/{parent}/assignments`: Creates an assignment object which allows the given project to submit jobs of a certain type using…
- `bigqueryreservation.projects.locations.capacityCommitments.list` — `GET /v1/{parent}/capacityCommitments`: Lists all the capacity commitments for the admin project.
- `bigqueryreservation.projects.locations.capacityCommitments.create` — `POST /v1/{parent}/capacityCommitments`: Creates a new capacity commitment resource.
- `bigqueryreservation.projects.locations.capacityCommitments.merge` — `POST /v1/{parent}/capacityCommitments:merge`: Merges capacity commitments of the same plan into a single commitment.
- `bigqueryreservation.projects.locations.reservations.list` — `GET /v1/{parent}/reservations`: Lists all the reservations for the project in the specified location.
- `bigqueryreservation.projects.locations.reservations.create` — `POST /v1/{parent}/reservations`: Creates a new reservation resource.
- `bigqueryreservation.projects.locations.searchAllAssignments` — `GET /v1/{parent}:searchAllAssignments`: Looks up assignments for a specified resource for a particular region.
- `bigqueryreservation.projects.locations.searchAssignments` — `GET /v1/{parent}:searchAssignments`: Deprecated: Looks up assignments for a specified resource for a particular region.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-bigqueryreservation-v1-openapi/`.
