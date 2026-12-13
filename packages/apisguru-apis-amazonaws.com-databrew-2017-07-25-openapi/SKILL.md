---
name: apisguru-apis-amazonaws-com-databrew-2017-07-25-openapi
description: Call the AWS Glue DataBrew API (version 2017-07-25, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-databrew-2017-07-25-openapi. Use when a task mentions AWS Glue DataBrew or operations such as BatchDeleteRecipeVersion, ListDatasets, CreateDataset.
---

# AWS Glue DataBrew

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Glue DataBrew API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-databrew-2017-07-25-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-databrew-2017-07-25-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://databrew.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 44 shown)

- `BatchDeleteRecipeVersion` — `POST /recipes/{name}/batchDeleteRecipeVersion`: Deletes one or more versions of a recipe at a time.
- `ListDatasets` — `GET /datasets`: Lists all of the DataBrew datasets.
- `CreateDataset` — `POST /datasets`: Creates a new DataBrew dataset.
- `CreateProfileJob` — `POST /profileJobs`: Creates a new job to analyze a dataset and create its data profile.
- `ListProjects` — `GET /projects`: Lists all of the DataBrew projects that are defined.
- `CreateProject` — `POST /projects`: Creates a new DataBrew project.
- `ListRecipes` — `GET /recipes`: Lists all of the DataBrew recipes that are defined.
- `CreateRecipe` — `POST /recipes`: Creates a new DataBrew recipe.
- `CreateRecipeJob` — `POST /recipeJobs`: Creates a new job to transform input data, using steps defined in an existing Glue DataBrew recipe
- `ListRulesets` — `GET /rulesets`: List all rulesets available in the current account or rulesets associated with a specific resource…
- `CreateRuleset` — `POST /rulesets`: Creates a new ruleset that can be used in a profile job to validate the data quality of a dataset.
- `ListSchedules` — `GET /schedules`: Lists the DataBrew schedules that are defined.
- `CreateSchedule` — `POST /schedules`: Creates a new schedule for one or more DataBrew jobs.
- `DescribeDataset` — `GET /datasets/{name}`: Returns the definition of a specific DataBrew dataset.
- `UpdateDataset` — `PUT /datasets/{name}`: Modifies the definition of an existing DataBrew dataset.
- `DeleteDataset` — `DELETE /datasets/{name}`: Deletes a dataset from DataBrew.
- `DescribeJob` — `GET /jobs/{name}`: Returns the definition of a specific DataBrew job.
- `DeleteJob` — `DELETE /jobs/{name}`: Deletes the specified DataBrew job.
- `DescribeProject` — `GET /projects/{name}`: Returns the definition of a specific DataBrew project.
- `UpdateProject` — `PUT /projects/{name}`: Modifies the definition of an existing DataBrew project.
- `DeleteProject` — `DELETE /projects/{name}`: Deletes an existing DataBrew project.
- `DeleteRecipeVersion` — `DELETE /recipes/{name}/recipeVersion/{recipeVersion}`: Deletes a single version of a DataBrew recipe.
- `DescribeRuleset` — `GET /rulesets/{name}`: Retrieves detailed information about the ruleset.
- `UpdateRuleset` — `PUT /rulesets/{name}`: Updates specified ruleset.
- `DeleteRuleset` — `DELETE /rulesets/{name}`: Deletes a ruleset.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-databrew-2017-07-25-openapi/`.
