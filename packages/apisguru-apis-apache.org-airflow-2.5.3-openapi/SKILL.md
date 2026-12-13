---
name: apisguru-apis-apache-org-airflow-2-5-3-openapi
description: Call the Airflow API (Stable) API (version 2.5.3, 73 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apache.org-airflow-2.5.3-openapi. Use when a task mentions Airflow API (Stable) or operations such as getconfig, getconnections, postconnection.
---

# Airflow API (Stable)

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Airflow API (Stable) API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apache.org-airflow-2.5.3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apache.org-airflow-2.5.3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/v1`.
4. Authentication: HTTP Basic (`Basic`), OpenID Connect (`GoogleOpenId`), HTTP Negotiate (`Kerberos`).

## Operations (25 of 73 shown)

- `getconfig` — `GET /config`: Get current configuration
- `getconnections` — `GET /connections`: List connections
- `postconnection` — `POST /connections`: Create a connection
- `testconnection` — `POST /connections/test`: Test a connection
- `getconnection` — `GET /connections/{connection_id}`: Get a connection
- `deleteconnection` — `DELETE /connections/{connection_id}`: Delete a connection
- `patchconnection` — `PATCH /connections/{connection_id}`: Update a connection
- `getdagsource` — `GET /dagSources/{file_token}`: Get a source code
- `getdagwarnings` — `GET /dagWarnings`: List dag warnings
- `getdags` — `GET /dags`: List DAGs
- `patchdags` — `PATCH /dags`: Update DAGs
- `getdag` — `GET /dags/{dag_id}`: Get basic information about a DAG
- `deletedag` — `DELETE /dags/{dag_id}`: Delete a DAG
- `patchdag` — `PATCH /dags/{dag_id}`: Update a DAG
- `postcleartaskinstances` — `POST /dags/{dag_id}/clearTaskInstances`: Clear a set of task instances
- `getdagruns` — `GET /dags/{dag_id}/dagRuns`: List DAG runs
- `postdagrun` — `POST /dags/{dag_id}/dagRuns`: Trigger a new DAG run
- `getdagrun` — `GET /dags/{dag_id}/dagRuns/{dag_run_id}`: Get a DAG run
- `deletedagrun` — `DELETE /dags/{dag_id}/dagRuns/{dag_run_id}`: Delete a DAG run
- `updatedagrunstate` — `PATCH /dags/{dag_id}/dagRuns/{dag_run_id}`: Modify a DAG run
- `cleardagrun` — `POST /dags/{dag_id}/dagRuns/{dag_run_id}/clear`: Clear a DAG run
- `setdagrunnote` — `PATCH /dags/{dag_id}/dagRuns/{dag_run_id}/setNote`: Update the DagRun note.
- `gettaskinstances` — `GET /dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances`: List task instances
- `gettaskinstance` — `GET /dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}`: Get a task instance
- `patchtaskinstance` — `PATCH /dags/{dag_id}/dagRuns/{dag_run_id}/taskInstances/{task_id}`: Updates the state of a task instance

## Verify

Run `bun test` inside `packages/apisguru-apis-apache.org-airflow-2.5.3-openapi/`.
