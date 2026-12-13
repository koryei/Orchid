---
name: apisguru-apis-amazonaws-com-migrationhuborchestrator-2021-8aa25
description: Call the AWS Migration Hub Orchestrator API (version 2021-08-28, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi. Use when a task mentions AWS Migration Hub Orchestrator or operations such as CreateWorkflow, CreateWorkflowStep, CreateWorkflowStepGroup.
---

# AWS Migration Hub Orchestrator

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Migration Hub Orchestrator API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://migrationhub-orchestrator.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 28 shown)

- `CreateWorkflow` — `POST /migrationworkflow/`: Create a workflow to orchestrate your migrations.
- `CreateWorkflowStep` — `POST /workflowstep`: Create a step in the migration workflow.
- `CreateWorkflowStepGroup` — `POST /workflowstepgroups`: Create a step group in a migration workflow.
- `GetWorkflow` — `GET /migrationworkflow/{id}`: Get migration workflow.
- `UpdateWorkflow` — `POST /migrationworkflow/{id}`: Update a migration workflow.
- `DeleteWorkflow` — `DELETE /migrationworkflow/{id}`: Delete a migration workflow.
- `DeleteWorkflowStep` — `DELETE /workflowstep/{id}#stepGroupId&workflowId`: Delete a step in a migration workflow.
- `GetWorkflowStepGroup` — `GET /workflowstepgroup/{id}#workflowId`: Get the step group of a migration workflow.
- `UpdateWorkflowStepGroup` — `POST /workflowstepgroup/{id}#workflowId`: Update the step group in a migration workflow.
- `DeleteWorkflowStepGroup` — `DELETE /workflowstepgroup/{id}#workflowId`: Delete a step group in a migration workflow.
- `GetTemplate` — `GET /migrationworkflowtemplate/{id}`: Get the template you want to use for creating a migration workflow.
- `GetTemplateStep` — `GET /templatestep/{id}#templateId&stepGroupId`: Get a specific step in a template.
- `GetTemplateStepGroup` — `GET /templates/{templateId}/stepgroups/{id}`: Get a step group in a template.
- `GetWorkflowStep` — `GET /workflowstep/{id}#workflowId&stepGroupId`: Get a step in the migration workflow.
- `ListPlugins` — `GET /plugins`: List AWS Migration Hub Orchestrator plugins.
- `ListTagsForResource` — `GET /tags/{resourceArn}`: List the tags added to a resource.
- `TagResource` — `POST /tags/{resourceArn}`: Tag a resource by specifying its Amazon Resource Name (ARN).
- `ListTemplateStepGroups` — `GET /templatestepgroups/{templateId}`: List the step groups in a template.
- `ListTemplateSteps` — `GET /templatesteps#templateId&stepGroupId`: List the steps in a template.
- `ListTemplates` — `GET /migrationworkflowtemplates`: List the templates available in Migration Hub Orchestrator to create a migration workflow.
- `ListWorkflowStepGroups` — `GET /workflowstepgroups#workflowId`: List the step groups in a migration workflow.
- `ListWorkflowSteps` — `GET /workflow/{workflowId}/workflowstepgroups/{stepGroupId}/workflowsteps`: List the steps in a workflow.
- `ListWorkflows` — `GET /migrationworkflows`: List the migration workflows.
- `RetryWorkflowStep` — `POST /retryworkflowstep/{id}#workflowId&stepGroupId`: Retry a failed step in a migration workflow.
- `StartWorkflow` — `POST /migrationworkflow/{id}/start`: Start a migration workflow.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-migrationhuborchestrator-2021-08-28-openapi/`.
