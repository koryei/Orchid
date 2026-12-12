import type { OrchidClient } from "./client";
import { type McpTool, tool } from "./mcpTypes";
import {
  batchAddOrModifyRunRequestSchema,
  batchEventCommandSchema,
  deleteTagsCommandSchema,
  modifyExperimentSchema,
} from "./bodySchemas";
import {
  EXPERIMENT_ID_PATH,
  EXPERIMENT_PATH,
  WORKSPACE_PATH,
  experimentIdInput,
  experimentInput,
  experimentQueryInput,
  queryParamsSchema,
  workspaceInput,
} from "./schemas";

const experimentIdBody = experimentIdInput.extend({ body: modifyExperimentSchema }).strict();
const experimentIdTags = experimentIdInput.extend({ body: deleteTagsCommandSchema }).strict();
const experimentEvents = experimentInput.extend({ body: batchEventCommandSchema }).strict();
const experimentRuns = experimentInput.extend({ body: batchAddOrModifyRunRequestSchema }).strict();
const experimentMetricsQuery = experimentQueryInput.extend({ body: queryParamsSchema }).strict();
const experimentRunsQuery = experimentInput.extend({ body: queryParamsSchema }).strict();
const workspaceQuery = workspaceInput.extend({ body: queryParamsSchema }).strict();

/** Experiment and workspace scoped MCP tools. */
export function experimentTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      "experiments_get_by_id",
      "Get details of an Experiment with specific Experiment Id.",
      "GET",
      EXPERIMENT_ID_PATH,
      "Experiments_GetById",
      experimentIdInput,
      (parsed) =>
        client.experimentsGetById({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          workspaceName: parsed.workspaceName,
          experimentId: parsed.experimentId,
        })
    ),
    tool(
      "experiments_update",
      "Update details of an Experiment with specific Experiment Id.",
      "PATCH",
      EXPERIMENT_ID_PATH,
      "Experiments_Update",
      experimentIdBody,
      (parsed) =>
        client.experimentsUpdate(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentId: parsed.experimentId,
          },
          parsed.body
        )
    ),
    tool(
      "experiments_delete_tags",
      "Delete list of Tags from a specific Experiment Id.",
      "DELETE",
      `${EXPERIMENT_ID_PATH}/tags`,
      "Experiments_DeleteTags",
      experimentIdTags,
      (parsed) =>
        client.experimentsDeleteTags(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentId: parsed.experimentId,
          },
          parsed.body
        )
    ),
    tool(
      "experiments_get",
      "Get details of an Experiment with specific Experiment name.",
      "GET",
      EXPERIMENT_PATH,
      "Experiments_Get",
      experimentInput,
      (parsed) =>
        client.experimentsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          workspaceName: parsed.workspaceName,
          experimentName: parsed.experimentName,
        })
    ),
    tool(
      "experiments_create",
      "Create a new Experiment.",
      "POST",
      EXPERIMENT_PATH,
      "Experiments_Create",
      experimentInput,
      (parsed) =>
        client.experimentsCreate({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          workspaceName: parsed.workspaceName,
          experimentName: parsed.experimentName,
        })
    ),
    tool(
      "events_batch_post",
      "Post event data to a specific Run Id.",
      "POST",
      `${EXPERIMENT_PATH}/batch/events`,
      "Events_BatchPost",
      experimentEvents,
      (parsed) =>
        client.eventsBatchPost(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
          },
          parsed.body
        )
    ),
    tool(
      "runs_batch_add_or_modify",
      "Add or Modify a batch of Runs for a given experiment.",
      "PATCH",
      `${EXPERIMENT_PATH}/batch/runs`,
      "Runs_BatchAddOrModify",
      experimentRuns,
      (parsed) =>
        client.runsBatchAddOrModify(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
          },
          parsed.body
        )
    ),
    tool(
      "run_metrics_get_by_query",
      "Get all Run Metrics for the specific Experiment with the specified query filters.",
      "POST",
      `${EXPERIMENT_PATH}/metrics:query`,
      "RunMetrics_GetByQuery",
      experimentMetricsQuery,
      (parsed) =>
        client.runMetricsGetByQuery(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
          },
          parsed.body,
          {
            mergeStrategyType: parsed.MergeStrategyType,
            mergeStrategyOptions: parsed.MergeStrategyOptions,
            mergeStrategyVersion: parsed["MergeStrategySettings.Version"],
            mergeStrategySelectMetrics: parsed["MergeStrategySettings.SelectMetrics"],
          }
        )
    ),
    tool(
      "runs_get_by_query",
      "Get all Runs for a specific Experiment with the specified query filters.",
      "POST",
      `${EXPERIMENT_PATH}/runs:query`,
      "Runs_GetByQuery",
      experimentRunsQuery,
      (parsed) =>
        client.runsGetByQuery(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            experimentName: parsed.experimentName,
          },
          parsed.body
        )
    ),
    tool(
      "experiments_get_by_query",
      "Get all experiments in a specific workspace with the specified query filters.",
      "POST",
      `${WORKSPACE_PATH}/experiments:query`,
      "Experiments_GetByQuery",
      workspaceQuery,
      (parsed) =>
        client.experimentsGetByQuery(
          {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          },
          parsed.body
        )
    ),
  ];
}
