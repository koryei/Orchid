import type { OrchidClient } from "./client";
import { type McpTool, tool } from "./mcpTypes";
import {
  artifactPathListSchema,
  baseEventSchema,
  batchMetricSchema,
  createRunSchema,
  metricSchema,
  runChildrenQuerySchema,
  runTagsSchema,
} from "./bodySchemas";
import {
  ARTIFACT_PATH,
  EXPERIMENT_PATH,
  RUN_PATH,
  artifactPathSchema,
  artifactQueryInput,
  continuationTokenSchema,
  metricInput,
  runInput,
} from "./schemas";

const artifactListQuery = runInput.extend({ continuationToken: continuationTokenSchema }).strict();
const artifactPathQuery = runInput.extend({ path: artifactPathSchema }).strict();
const runPatch = runInput.extend({ body: createRunSchema }).strict();
const runArtifactBatch = runInput.extend({ body: artifactPathListSchema }).strict();
const runMetricBatch = runInput.extend({ body: batchMetricSchema }).strict();
const runEventPost = runInput.extend({ body: baseEventSchema }).strict();
const runMetricPost = runInput.extend({ body: metricSchema }).strict();

/** Path parameters shared by every run scoped tool. */
interface RunScope {
  subscriptionId?: string;
  resourceGroupName: string;
  workspaceName: string;
  experimentName: string;
  runId: string;
}

function runPathParams(parsed: RunScope): RunScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    workspaceName: parsed.workspaceName,
    experimentName: parsed.experimentName,
    runId: parsed.runId,
  };
}

/** Run, metric and artifact scoped MCP tools. */
export function runTools(client: OrchidClient): readonly McpTool[] {
  return [
    tool(
      "run_metrics_get",
      "Get Metric details for a specific Metric Id.",
      "GET",
      `${EXPERIMENT_PATH}/metrics/{metricId}`,
      "RunMetrics_Get",
      metricInput,
      (parsed) =>
        client.runMetricsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          workspaceName: parsed.workspaceName,
          experimentName: parsed.experimentName,
          metricId: parsed.metricId,
        })
    ),
    tool("runs_get", "Get Run details of a specific Run Id.", "GET", RUN_PATH, "Runs_Get", runInput, (parsed) =>
      client.runsGet(runPathParams(parsed))
    ),
    tool(
      "runs_patch",
      "Add a new Run or Modify an existing Run.",
      "PATCH",
      RUN_PATH,
      "Runs_Patch",
      runPatch,
      (parsed) => client.runsPatch(runPathParams(parsed), parsed.body)
    ),
    tool(
      "run_artifacts_list_in_container",
      "Get Artifacts in container for a specific Run Id.",
      "GET",
      ARTIFACT_PATH,
      "RunArtifacts_ListInContainer",
      artifactListQuery,
      (parsed) =>
        client.runArtifactsListInContainer(runPathParams(parsed), {
          continuationToken: parsed.continuationToken,
        })
    ),
    tool(
      "run_artifacts_get_sas_uri",
      "Get URI of an Artifact for a specific Run Id.",
      "GET",
      `${ARTIFACT_PATH}/artifacturi`,
      "RunArtifacts_GetSasUri",
      artifactPathQuery,
      (parsed) => client.runArtifactsGetSasUri(runPathParams(parsed), { path: parsed.path })
    ),
    tool(
      "run_artifacts_batch_create_empty_artifacts",
      "Create a batch of empty Artifacts in a specific Run.",
      "POST",
      `${ARTIFACT_PATH}/batch/metadata`,
      "RunArtifacts_BatchCreateEmptyArtifacts",
      runArtifactBatch,
      (parsed) => client.runArtifactsBatchCreateEmptyArtifacts(runPathParams(parsed), parsed.body)
    ),
    tool(
      "run_artifacts_get_content_information",
      "Get Artifact content information for given Run Id.",
      "GET",
      `${ARTIFACT_PATH}/contentinfo`,
      "RunArtifacts_GetContentInformation",
      artifactPathQuery,
      (parsed) => client.runArtifactsGetContentInformation(runPathParams(parsed), { path: parsed.path })
    ),
    tool(
      "run_artifacts_get_by_id",
      "Get Artifact for a specific Id.",
      "GET",
      `${ARTIFACT_PATH}/metadata`,
      "RunArtifacts_GetById",
      artifactPathQuery,
      (parsed) => client.runArtifactsGetById(runPathParams(parsed), { path: parsed.path })
    ),
    tool(
      "run_artifacts_list_in_path",
      "Get Artifacts in the provided path for a specific Run Id.",
      "GET",
      `${ARTIFACT_PATH}/path`,
      "RunArtifacts_ListInPath",
      artifactQueryInput,
      (parsed) =>
        client.runArtifactsListInPath(runPathParams(parsed), {
          path: parsed.path,
          continuationToken: parsed.continuationToken,
        })
    ),
    tool(
      "run_artifacts_list_sas_by_prefix",
      "Get SAS of an Artifact in the specified path.",
      "GET",
      `${ARTIFACT_PATH}/prefix/contentinfo`,
      "RunArtifacts_ListSasByPrefix",
      artifactQueryInput,
      (parsed) =>
        client.runArtifactsListSasByPrefix(runPathParams(parsed), {
          path: parsed.path,
          continuationToken: parsed.continuationToken,
        })
    ),
    tool(
      "run_metrics_batch_post",
      "Post Metrics to a specific Run Id.",
      "POST",
      `${RUN_PATH}/batch/metrics`,
      "RunMetrics_BatchPost",
      runMetricBatch,
      async (parsed) => {
        await client.runMetricsBatchPost(runPathParams(parsed), parsed.body);
        return null;
      }
    ),
    tool(
      "runs_get_child",
      "Get details of all child runs for the specified Run Id with the specified filters.",
      "GET",
      `${RUN_PATH}/children`,
      "Runs_GetChild",
      runChildrenQuerySchema,
      (parsed) =>
        client.runsGetChild(runPathParams(parsed), {
          filter: parsed.$filter,
          continuationToken: parsed.$continuationtoken,
          orderBy: parsed.$orderby,
          sortOrder: parsed.$sortorder,
          top: parsed.$top,
          count: parsed.$count,
        })
    ),
    tool(
      "runs_get_details",
      "Get Run Details for a specific Run Id.",
      "GET",
      `${RUN_PATH}/details`,
      "Runs_GetDetails",
      runInput,
      (parsed) => client.runsGetDetails(runPathParams(parsed))
    ),
    tool(
      "events_post",
      "Post event data to a specific Run Id.",
      "POST",
      `${RUN_PATH}/events`,
      "Events_Post",
      runEventPost,
      async (parsed) => {
        await client.eventsPost(runPathParams(parsed), parsed.body);
        return null;
      }
    ),
    tool(
      "run_metrics_post",
      "Post a Metric to a specific Run Id.",
      "POST",
      `${RUN_PATH}/metrics`,
      "RunMetrics_Post",
      runMetricPost,
      async (parsed) => {
        await client.runMetricsPost(runPathParams(parsed), parsed.body);
        return null;
      }
    ),
    tool(
      "runs_delete_tags",
      "Delete list of Tags from a specific Run Id.",
      "DELETE",
      `${RUN_PATH}/tags`,
      "Runs_DeleteTags",
      runTagsSchema,
      (parsed) => client.runsDeleteTags(runPathParams(parsed), parsed.tags)
    ),
  ];
}
