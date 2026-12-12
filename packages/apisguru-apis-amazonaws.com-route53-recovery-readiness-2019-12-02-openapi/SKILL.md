---
name: apisguru-apis-amazonaws-com-route53-recovery-readiness-201-a63d6
description: Call the AWS Route53 Recovery Readiness API (version 2019-12-02, 32 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi. Use when a task mentions AWS Route53 Recovery Readiness or operations such as ListCells, CreateCell, ListCrossAccountAuthorizations.
---

# AWS Route53 Recovery Readiness

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Route53 Recovery Readiness API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://route53-recovery-readiness.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 32 shown)

- `ListCells` — `GET /cells`: Lists the cells for an account.
- `CreateCell` — `POST /cells`: Creates a cell in an account.
- `ListCrossAccountAuthorizations` — `GET /crossaccountauthorizations`: Lists the cross-account readiness authorizations that are in place for an account.
- `CreateCrossAccountAuthorization` — `POST /crossaccountauthorizations`: Creates a cross-account readiness authorization.
- `ListReadinessChecks` — `GET /readinesschecks`: Lists the readiness checks for an account.
- `CreateReadinessCheck` — `POST /readinesschecks`: Creates a readiness check in an account.
- `ListRecoveryGroups` — `GET /recoverygroups`: Lists the recovery groups in an account.
- `CreateRecoveryGroup` — `POST /recoverygroups`: Creates a recovery group in an account.
- `ListResourceSets` — `GET /resourcesets`: Lists the resource sets in an account.
- `CreateResourceSet` — `POST /resourcesets`: Creates a resource set.
- `GetCell` — `GET /cells/{cellName}`: Gets information about a cell including cell name, cell Amazon Resource Name (ARN), ARNs of nested…
- `UpdateCell` — `PUT /cells/{cellName}`: Updates a cell to replace the list of nested cells with a new list of nested cells.
- `DeleteCell` — `DELETE /cells/{cellName}`: Delete a cell.
- `DeleteCrossAccountAuthorization` — `DELETE /crossaccountauthorizations/{crossAccountAuthorization}`: Deletes cross account readiness authorization.
- `GetReadinessCheck` — `GET /readinesschecks/{readinessCheckName}`: Gets details about a readiness check.
- `UpdateReadinessCheck` — `PUT /readinesschecks/{readinessCheckName}`: Updates a readiness check.
- `DeleteReadinessCheck` — `DELETE /readinesschecks/{readinessCheckName}`: Deletes a readiness check.
- `GetRecoveryGroup` — `GET /recoverygroups/{recoveryGroupName}`: Gets details about a recovery group, including a list of the cells that are included in it.
- `UpdateRecoveryGroup` — `PUT /recoverygroups/{recoveryGroupName}`: Updates a recovery group.
- `DeleteRecoveryGroup` — `DELETE /recoverygroups/{recoveryGroupName}`: Deletes a recovery group.
- `GetResourceSet` — `GET /resourcesets/{resourceSetName}`: Displays the details about a resource set, including a list of the resources in the set.
- `UpdateResourceSet` — `PUT /resourcesets/{resourceSetName}`: Updates a resource set.
- `DeleteResourceSet` — `DELETE /resourcesets/{resourceSetName}`: Deletes a resource set.
- `GetArchitectureRecommendations` — `GET /recoverygroups/{recoveryGroupName}/architectureRecommendations`: Gets recommendations about architecture designs for improving resiliency for an application, based…
- `GetCellReadinessSummary` — `GET /cellreadiness/{cellName}`: Gets readiness for a cell.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi/`.
