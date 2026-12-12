---
name: apisguru-apis-amazonaws-com-robomaker-2018-06-29-openapi
description: Call the AWS RoboMaker API (version 2018-06-29, 57 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi. Use when a task mentions AWS RoboMaker or operations such as BatchDeleteWorlds, BatchDescribeSimulationJob, CancelDeploymentJob.
---

# AWS RoboMaker

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS RoboMaker API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://robomaker.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 57 shown)

- `BatchDeleteWorlds` — `POST /batchDeleteWorlds`: Deletes one or more worlds in a batch operation.
- `BatchDescribeSimulationJob` — `POST /batchDescribeSimulationJob`: Describes one or more simulation jobs.
- `CancelDeploymentJob` — `POST /cancelDeploymentJob`: Cancels the specified deployment job.
- `CancelSimulationJob` — `POST /cancelSimulationJob`: Cancels the specified simulation job.
- `CancelSimulationJobBatch` — `POST /cancelSimulationJobBatch`: Cancels a simulation job batch.
- `CancelWorldExportJob` — `POST /cancelWorldExportJob`: Cancels the specified export job.
- `CancelWorldGenerationJob` — `POST /cancelWorldGenerationJob`: Cancels the specified world generator job.
- `CreateDeploymentJob` — `POST /createDeploymentJob`: Deploys a specific version of a robot application to robots in a fleet.
- `CreateFleet` — `POST /createFleet`: Creates a fleet, a logical group of robots running the same robot application.
- `CreateRobot` — `POST /createRobot`: Creates a robot.
- `CreateRobotApplication` — `POST /createRobotApplication`: Creates a robot application.
- `CreateRobotApplicationVersion` — `POST /createRobotApplicationVersion`: Creates a version of a robot application.
- `CreateSimulationApplication` — `POST /createSimulationApplication`: Creates a simulation application.
- `CreateSimulationApplicationVersion` — `POST /createSimulationApplicationVersion`: Creates a simulation application with a specific revision id.
- `CreateSimulationJob` — `POST /createSimulationJob`: Creates a simulation job.
- `CreateWorldExportJob` — `POST /createWorldExportJob`: Creates a world export job.
- `CreateWorldGenerationJob` — `POST /createWorldGenerationJob`: Creates worlds using the specified template.
- `CreateWorldTemplate` — `POST /createWorldTemplate`: Creates a world template.
- `DeleteFleet` — `POST /deleteFleet`: Deletes a fleet.
- `DeleteRobot` — `POST /deleteRobot`: Deletes a robot.
- `DeleteRobotApplication` — `POST /deleteRobotApplication`: Deletes a robot application.
- `DeleteSimulationApplication` — `POST /deleteSimulationApplication`: Deletes a simulation application.
- `DeleteWorldTemplate` — `POST /deleteWorldTemplate`: Deletes a world template.
- `DeregisterRobot` — `POST /deregisterRobot`: Deregisters a robot.
- `DescribeDeploymentJob` — `POST /describeDeploymentJob`: Describes a deployment job.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-robomaker-2018-06-29-openapi/`.
