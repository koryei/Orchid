---
name: apisguru-apis-amazonaws-com-rds-data-2018-08-01-openapi
description: Call the AWS RDS DataService API (version 2018-08-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rds-data-2018-08-01-openapi. Use when a task mentions AWS RDS DataService or operations such as BatchExecuteStatement, BeginTransaction, CommitTransaction.
---

# AWS RDS DataService

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS RDS DataService API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-rds-data-2018-08-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-rds-data-2018-08-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://rds-data.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (6)

- `BatchExecuteStatement` — `POST /BatchExecute`: Runs a batch SQL statement over an array of data.
- `BeginTransaction` — `POST /BeginTransaction`: Starts a SQL transaction.
- `CommitTransaction` — `POST /CommitTransaction`: Ends a SQL transaction started with the BeginTransaction operation and commits the changes.
- `ExecuteSql` — `POST /ExecuteSql`: Runs one or more SQL statements.
- `ExecuteStatement` — `POST /Execute`: Runs a SQL statement against a database.
- `RollbackTransaction` — `POST /RollbackTransaction`: Performs a rollback of a transaction.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rds-data-2018-08-01-openapi/`.
