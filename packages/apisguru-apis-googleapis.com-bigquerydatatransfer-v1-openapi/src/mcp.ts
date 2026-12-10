/**
 * Semantic MCP (Model Context Protocol) server surface for the BigQuery
 * Data Transfer API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link BigQueryDataTransferClient}.
 */
import { z } from "zod";
import { BigQueryDataTransferClient } from "./client";
import type { JsonValue } from "./types";

/** A single MCP tool exposing one BigQuery Data Transfer operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: BigQueryDataTransferClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: BigQueryDataTransferClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: BigQueryDataTransferClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Recursive schema for arbitrary JSON values accepted by Google APIs. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe(
    "Google resource name, e.g. `projects/p/transferConfigs/c` or `projects/p/locations/l/transferConfigs/c/runs/r`."
  );

const transferState = z.enum([
  "TRANSFER_STATE_UNSPECIFIED",
  "PENDING",
  "RUNNING",
  "SUCCEEDED",
  "FAILED",
  "CANCELLED",
]);

const messageSeverity = z.enum(["MESSAGE_SEVERITY_UNSPECIFIED", "INFO", "WARNING", "ERROR"]);

const commonQuery = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector for a partial response."),
  key: z.string().optional().describe("API key."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return an indented response."),
  quotaUser: z.string().optional().describe("Quota bucket for the request."),
  upload_protocol: z.string().optional().describe("Upload protocol."),
  uploadType: z.string().optional().describe("Legacy upload protocol."),
};

const pageQuery = {
  pageSize: z.number().int().positive().optional().describe("Maximum number of results to return."),
  pageToken: z.string().optional().describe("Token from a previous response's `nextPageToken`."),
};

const transferConfigSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    dataSourceId: z.string().optional(),
    destinationDatasetId: z.string().optional(),
    schedule: z.string().optional(),
    disabled: z.boolean().optional(),
    dataRefreshWindowDays: z.number().int().optional(),
    datasetRegion: z.string().optional(),
    notificationPubsubTopic: z.string().optional(),
    params: z.record(z.string(), jsonValue).optional(),
    state: transferState.optional(),
    userId: z.string().optional(),
    nextRunTime: z.string().optional(),
    updateTime: z.string().optional(),
    emailPreferences: z.object({ enableFailureEmail: z.boolean().optional() }).strict().optional(),
    encryptionConfiguration: z.object({ kmsKeyName: z.string().optional() }).strict().optional(),
    scheduleOptions: z
      .object({
        disableAutoScheduling: z.boolean().optional(),
        startTime: z.string().optional(),
        endTime: z.string().optional(),
      })
      .strict()
      .optional(),
    ownerInfo: z.object({ email: z.string().optional() }).strict().optional(),
  })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_locations",
    description: "Lists the supported BigQuery Data Transfer locations for a project.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z.object({ name: resourceName, filter: z.string().optional(), ...pageQuery, ...commonQuery }).strict(),
    handler: (input, client) =>
      client.listLocations(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_data_sources",
    description: "Lists the supported data sources and their transfer settings.",
    method: "GET",
    path: "/v1/{parent}/dataSources",
    inputSchema: z.object({ parent: resourceName, ...pageQuery, ...commonQuery }).strict(),
    handler: (input, client) =>
      client.listDataSources(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "check_valid_creds",
    description: "Returns true when valid credentials exist for the data source and user.",
    method: "POST",
    path: "/v1/{name}:checkValidCreds",
    inputSchema: z.object({ name: resourceName, ...commonQuery }).strict(),
    handler: (input, client) => client.checkValidCreds(input.name, {}),
  }),
  defineTool({
    name: "enroll_data_sources",
    description: "Enrolls data sources in a user project so transfer configs can be created.",
    method: "POST",
    path: "/v1/{name}:enrollDataSources",
    inputSchema: z
      .object({
        name: resourceName,
        dataSourceIds: z.array(z.string().min(1)).min(1).describe("Data sources to enroll."),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.enrollDataSources(input.name, { dataSourceIds: input.dataSourceIds }),
  }),
  defineTool({
    name: "unenroll_data_sources",
    description: "Unenrolls data sources from a user project and stops their scheduling.",
    method: "POST",
    path: "/v1/{name}:unenrollDataSources",
    inputSchema: z
      .object({
        name: resourceName,
        dataSourceIds: z.array(z.string().min(1)).min(1).describe("Data sources to unenroll."),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) => client.unenrollDataSources(input.name, { dataSourceIds: input.dataSourceIds }),
  }),
  defineTool({
    name: "list_transfer_configs",
    description: "Lists the transfer configurations owned by a project in a location.",
    method: "GET",
    path: "/v1/{parent}/transferConfigs",
    inputSchema: z
      .object({
        parent: resourceName,
        dataSourceIds: z.array(z.string()).optional().describe("Only configurations of these data sources."),
        ...pageQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.listTransferConfigs(input.parent, {
        dataSourceIds: input.dataSourceIds,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_transfer_config",
    description: "Creates a new data transfer configuration.",
    method: "POST",
    path: "/v1/{parent}/transferConfigs",
    inputSchema: z
      .object({
        parent: resourceName,
        body: transferConfigSchema,
        authorizationCode: z.string().optional(),
        serviceAccountName: z.string().optional(),
        versionInfo: z.string().optional(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.createTransferConfig(input.parent, input.body, {
        authorizationCode: input.authorizationCode,
        serviceAccountName: input.serviceAccountName,
        versionInfo: input.versionInfo,
      }),
  }),
  defineTool({
    name: "update_transfer_config",
    description: "Updates a data transfer configuration; all fields must be set.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        body: transferConfigSchema,
        updateMask: z.string().describe("Required list of fields to be updated."),
        authorizationCode: z.string().optional(),
        serviceAccountName: z.string().optional(),
        versionInfo: z.string().optional(),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.updateTransferConfig(input.name, input.body, {
        updateMask: input.updateMask,
        authorizationCode: input.authorizationCode,
        serviceAccountName: input.serviceAccountName,
        versionInfo: input.versionInfo,
      }),
  }),
  defineTool({
    name: "schedule_runs",
    description: "Creates transfer runs for a time range [start_time, end_time].",
    method: "POST",
    path: "/v1/{parent}:scheduleRuns",
    inputSchema: z
      .object({
        parent: resourceName,
        startTime: z.string().describe("Required start time, e.g. `2017-05-25T00:00:00+00:00`."),
        endTime: z.string().describe("Required end time, e.g. `2017-05-30T00:00:00+00:00`."),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.scheduleRuns(input.parent, { startTime: input.startTime, endTime: input.endTime }),
  }),
  defineTool({
    name: "start_manual_runs",
    description: "Starts manual transfer runs to be executed now.",
    method: "POST",
    path: "/v1/{parent}:startManualRuns",
    inputSchema: z
      .object({
        parent: resourceName,
        requestedRunTime: z.string().optional().describe("A specific past run time."),
        requestedTimeRange: z
          .object({
            startTime: z.string().optional(),
            endTime: z.string().optional(),
          })
          .strict()
          .optional()
          .describe("A past time range for the runs."),
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.startManualRuns(input.parent, {
        requestedRunTime: input.requestedRunTime,
        requestedTimeRange: input.requestedTimeRange,
      }),
  }),
  defineTool({
    name: "list_transfer_runs",
    description: "Returns information about running and completed transfer runs.",
    method: "GET",
    path: "/v1/{parent}/runs",
    inputSchema: z
      .object({
        parent: resourceName,
        runAttempt: z.enum(["RUN_ATTEMPT_UNSPECIFIED", "LATEST"]).optional(),
        states: z.array(transferState).optional().describe("Only runs in these states."),
        ...pageQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.listTransferRuns(input.parent, {
        runAttempt: input.runAttempt,
        states: input.states,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "get_transfer_run",
    description: "Returns information about a particular transfer run.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...commonQuery }).strict(),
    handler: (input, client) => client.getTransferRun(input.name),
  }),
  defineTool({
    name: "delete_transfer_run",
    description: "Deletes the specified transfer run.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, ...commonQuery }).strict(),
    handler: (input, client) => client.deleteTransferRun(input.name),
  }),
  defineTool({
    name: "list_transfer_logs",
    description: "Returns log messages for the transfer run.",
    method: "GET",
    path: "/v1/{parent}/transferLogs",
    inputSchema: z
      .object({
        parent: resourceName,
        messageTypes: z.array(messageSeverity).optional().describe("Message severities to return."),
        ...pageQuery,
        ...commonQuery,
      })
      .strict(),
    handler: (input, client) =>
      client.listTransferLogs(input.parent, {
        messageTypes: input.messageTypes,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: BigQueryDataTransferClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
