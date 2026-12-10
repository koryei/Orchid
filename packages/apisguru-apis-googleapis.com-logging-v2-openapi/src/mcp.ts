/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Logging API v2.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link LoggingClient}.
 */
import { z } from "zod";
import { LoggingClient } from "./client";
import type {
  CmekSettings,
  JsonMap,
  LogBucket,
  LogEntry,
  LogExclusion,
  LogMetric,
  LogSink,
  LogView,
  SavedQuery,
  Settings,
} from "./types";

/** A single MCP tool exposing one Logging operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: LoggingClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: LoggingClient) => Promise<unknown>;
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
    handler: (args: unknown, client: LoggingClient): Promise<unknown> => config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = (what: string) =>
  z
    .string()
    .min(1)
    .max(2048)
    .refine((value) => !/[\r\n\u0000]/.test(value), "must not contain CR, LF or NUL")
    .describe(`Full resource name of the ${what}, e.g. projects/my-project/locations/global/buckets/my-bucket`);

const name = resourceName("resource");
const parent = resourceName("parent resource");
const logName = resourceName("log");
const metricName = resourceName("logs-based metric");
const sinkName = resourceName("sink");

const pageSize = z.number().int().min(0).max(10_000).optional().describe("Maximum number of results to return");
const pageToken = z.string().max(4096).optional().describe("nextPageToken from a previous response");
const updateMask = z.string().max(4096).optional().describe("Field mask of the fields to update");
const filter = z.string().max(20_000).optional().describe("Standard list filter expression");
const bucketId = z.string().min(1).max(100).optional().describe("Client-assigned bucket identifier");
const viewId = z.string().min(1).max(100).optional().describe("Client-assigned view identifier");
const linkId = z.string().min(1).max(100).optional().describe("Client-assigned link identifier");
const savedQueryId = z.string().min(1).max(100).optional().describe("Client-assigned saved query identifier");
const customWriterIdentity = z
  .string()
  .max(512)
  .optional()
  .describe("Service account (serviceAccount:some@email) used to write exported entries");
const uniqueWriterIdentity = z
  .boolean()
  .optional()
  .describe("Whether the sink returns a unique writer identity (service agent)");
const pagingQuery = z
  .object({ pageSize, pageToken })
  .strict()
  .optional()
  .describe("Optional paging query parameters");

const entrySchema = z
  .object({
    logName: z.string().max(512).optional(),
    timestamp: z.string().max(64).optional(),
    severity: z.enum(["DEFAULT", "DEBUG", "INFO", "NOTICE", "WARNING", "ERROR", "CRITICAL", "ALERT", "EMERGENCY"]).optional(),
    insertId: z.string().max(256).optional(),
    labels: z.record(z.string(), z.string()).optional(),
    resource: z.object({ type: z.string(), labels: z.record(z.string(), z.string()).optional() }).optional(),
    textPayload: z.string().optional(),
    jsonPayload: z.record(z.string(), z.unknown()).optional(),
    protoPayload: z.record(z.string(), z.unknown()).optional(),
    trace: z.string().max(1024).optional(),
    spanId: z.string().max(64).optional(),
  })
  .strict()
  .describe("A single log entry");

const metricSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(8000).optional(),
    filter: z.string().min(1).max(20_000),
    disabled: z.boolean().optional(),
    bucketName: z.string().max(1024).optional(),
    valueExtractor: z.string().max(4000).optional(),
    labelExtractors: z.record(z.string(), z.string()).optional(),
    version: z.enum(["V2", "V1"]).optional(),
  })
  .strict()
  .describe("A logs-based metric definition");

const bucketSchema = z
  .object({
    name: z.string().max(1024).optional(),
    description: z.string().max(8000).optional(),
    retentionDays: z.number().int().min(0).max(36_500).optional(),
    locked: z.boolean().optional(),
    analyticsEnabled: z.boolean().optional(),
    restrictedFields: z.array(z.string().max(2048)).optional(),
  })
  .strict()
  .describe("A log bucket definition");

const viewSchema = z
  .object({
    name: z.string().max(1024).optional(),
    description: z.string().max(8000).optional(),
    filter: z.string().max(20_000).optional(),
  })
  .strict()
  .describe("A view over log entries in a bucket");

const exclusionSchema = z
  .object({
    name: z.string().max(100).optional(),
    description: z.string().max(8000).optional(),
    filter: z.string().min(1).max(20_000),
    disabled: z.boolean().optional(),
  })
  .strict()
  .describe("An exclusion on the _Default sink");

const sinkSchema = z
  .object({
    name: z.string().max(512).optional(),
    destination: z.string().min(1).max(2048),
    filter: z.string().max(20_000).optional(),
    description: z.string().max(8000).optional(),
    disabled: z.boolean().optional(),
    includeChildren: z.boolean().optional(),
    exclusions: z.array(z.object({ filter: z.string().max(20_000), name: z.string().max(100).optional() })).optional(),
  })
  .strict()
  .describe("A sink exporting log entries to a destination");

const savedQuerySchema = z
  .object({
    displayName: z.string().max(256).optional(),
    description: z.string().max(8000).optional(),
    visibility: z.enum(["VISIBILITY_UNSPECIFIED", "PRIVATE", "SHARED"]),
    loggingQuery: z.object({ filter: z.string().max(20_000) }).optional(),
    opsAnalyticsQuery: z.object({ sqlQueryText: z.string().max(20_000) }).optional(),
  })
  .strict()
  .describe("A saved Logs Explorer or Log Analytics query");

const cmekSchema = z
  .object({
    name: z.string().max(1024).optional(),
    kmsKeyName: z.string().max(2048).optional(),
  })
  .strict()
  .describe("Customer-managed encryption key settings");

const settingsSchema = z
  .object({
    name: z.string().max(1024).optional(),
    kmsKeyName: z.string().max(2048).optional(),
    storageLocation: z.string().max(64).optional(),
    disableDefaultSink: z.boolean().optional(),
  })
  .strict()
  .describe("Resource settings for the Log Router");

const emptyBody = z.object({}).strict().optional().describe("Empty request body");

// ---- tools ---------------------------------------------------------------

/** Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair. */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "entries_copy",
    description: "Copies log entries from a log bucket to a Cloud Storage bucket.",
    method: "POST",
    path: "/v2/entries:copy",
    inputSchema: z
      .object({
        name: resourceName("source log bucket"),
        destination: z.string().min(1).max(2048).describe("Destination bucket, e.g. storage.googleapis.com/my-bucket"),
        filter: z.string().max(20_000).optional(),
      })
      .strict(),
    handler: (input, client) => client.copyEntries({ name: input.name, destination: input.destination, filter: input.filter }),
  }),
  defineTool({
    name: "entries_list",
    description: "Lists log entries matching a filter across one or more resources.",
    method: "POST",
    path: "/v2/entries:list",
    inputSchema: z
      .object({
        resourceNames: z.array(z.string().min(1).max(2048)).min(1).max(100),
        filter: z.string().max(20_000).optional(),
        orderBy: z.string().max(256).optional(),
        pageSize: z.number().int().optional(),
        pageToken: pageToken,
      })
      .strict(),
    handler: (input, client) => client.listEntries(input),
  }),
  defineTool({
    name: "entries_tail",
    description: "Streams log entries as they are received for a set of resources.",
    method: "POST",
    path: "/v2/entries:tail",
    inputSchema: z
      .object({
        resourceNames: z.array(z.string().min(1).max(2048)).min(1),
        filter: z.string().max(20_000).optional(),
        bufferWindow: z.string().max(32).optional().describe("Buffer window as a protobuf duration, e.g. 2s"),
      })
      .strict(),
    handler: (input, client) => client.tailEntries(input),
  }),
  defineTool({
    name: "entries_write",
    description: "Writes one or more log entries to Cloud Logging.",
    method: "POST",
    path: "/v2/entries:write",
    inputSchema: z
      .object({
        logName: z.string().max(512).optional(),
        resource: z.object({ type: z.string(), labels: z.record(z.string(), z.string()).optional() }).optional(),
        labels: z.record(z.string(), z.string()).optional(),
        entries: z.array(entrySchema).min(1),
        partialSuccess: z.boolean().optional(),
        dryRun: z.boolean().optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.writeEntries({
        logName: input.logName,
        resource: input.resource,
        labels: input.labels,
        entries: input.entries as LogEntry[],
        partialSuccess: input.partialSuccess,
        dryRun: input.dryRun,
      }),
  }),
  defineTool({
    name: "monitored_resource_descriptors_list",
    description: "Lists the descriptors for monitored resource types used by Logging.",
    method: "GET",
    path: "/v2/monitoredResourceDescriptors",
    inputSchema: z.object({ pageSize, pageToken }).strict(),
    handler: (input, client) => client.listMonitoredResourceDescriptors(input),
  }),
  defineTool({
    name: "logs_delete",
    description: "Deletes all log entries in a log for the _Default bucket.",
    method: "DELETE",
    path: "/v2/{logName}",
    inputSchema: z.object({ logName }).strict(),
    handler: (input, client) => client.deleteLog(input.logName),
  }),
  defineTool({
    name: "metrics_delete",
    description: "Deletes a logs-based metric.",
    method: "DELETE",
    path: "/v2/{metricName}",
    inputSchema: z.object({ metricName }).strict(),
    handler: (input, client) => client.deleteMetric(input.metricName),
  }),
  defineTool({
    name: "metrics_get",
    description: "Gets a logs-based metric.",
    method: "GET",
    path: "/v2/{metricName}",
    inputSchema: z.object({ metricName }).strict(),
    handler: (input, client) => client.getMetric(input.metricName),
  }),
  defineTool({
    name: "metrics_update",
    description: "Creates or updates a logs-based metric.",
    method: "PUT",
    path: "/v2/{metricName}",
    inputSchema: z.object({ metricName, body: metricSchema }).strict(),
    handler: (input, client) => client.updateMetric(input.metricName, input.body as LogMetric),
  }),
  defineTool({
    name: "saved_queries_delete",
    description: "Deletes a saved query created by the caller.",
    method: "DELETE",
    path: "/v2/{name}",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.deleteSavedQuery(input.name),
  }),
  defineTool({
    name: "operations_get",
    description: "Gets the latest state of a long-running operation.",
    method: "GET",
    path: "/v2/{name}",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.getOperation(input.name),
  }),
  defineTool({
    name: "views_patch",
    description: "Updates a view on a log bucket.",
    method: "PATCH",
    path: "/v2/{name}",
    inputSchema: z.object({ name, updateMask, body: viewSchema }).strict(),
    handler: (input, client) => client.updateView(input.name, input.body as LogView, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "cmek_settings_get",
    description: "Gets the Log Router CMEK settings for a resource.",
    method: "GET",
    path: "/v2/{name}/cmekSettings",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.getCmekSettings(input.name),
  }),
  defineTool({
    name: "cmek_settings_update",
    description: "Updates the Log Router CMEK settings for a resource.",
    method: "PATCH",
    path: "/v2/{name}/cmekSettings",
    inputSchema: z.object({ name, updateMask, body: cmekSchema }).strict(),
    handler: (input, client) => client.updateCmekSettings(input.name, input.body as CmekSettings, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "locations_list",
    description: "Lists information about the supported locations for this service.",
    method: "GET",
    path: "/v2/{name}/locations",
    inputSchema: z.object({ name, pageSize, pageToken, filter }).strict(),
    handler: (input, client) => client.listLocations(input.name, input),
  }),
  defineTool({
    name: "operations_list",
    description: "Lists operations that match the specified filter on a resource.",
    method: "GET",
    path: "/v2/{name}/operations",
    inputSchema: z.object({ name, pageSize, pageToken, filter }).strict(),
    handler: (input, client) => client.listOperations(input.name, input),
  }),
  defineTool({
    name: "settings_get",
    description: "Gets the settings for a project, folder, organization or billing account.",
    method: "GET",
    path: "/v2/{name}/settings",
    inputSchema: z.object({ name }).strict(),
    handler: (input, client) => client.getSettings(input.name),
  }),
  defineTool({
    name: "settings_update",
    description: "Updates the settings for a project, folder, organization or billing account.",
    method: "PATCH",
    path: "/v2/{name}/settings",
    inputSchema: z.object({ name, updateMask, body: settingsSchema }).strict(),
    handler: (input, client) => client.updateSettings(input.name, input.body as Settings, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "operations_cancel",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v2/{name}:cancel",
    inputSchema: z.object({ name, body: emptyBody }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "buckets_undelete",
    description: "Undeletes a log bucket within the 7 day grace period.",
    method: "POST",
    path: "/v2/{name}:undelete",
    inputSchema: z.object({ name, body: emptyBody }).strict(),
    handler: (input, client) => client.undeleteBucket(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "buckets_update_async",
    description: "Updates a log bucket asynchronously.",
    method: "POST",
    path: "/v2/{name}:updateAsync",
    inputSchema: z.object({ name, updateMask, body: bucketSchema }).strict(),
    handler: (input, client) => client.updateBucketAsync(input.name, input.body as LogBucket, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "buckets_list",
    description: "Lists log buckets under a parent resource.",
    method: "GET",
    path: "/v2/{parent}/buckets",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listBuckets(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "buckets_create",
    description: "Creates a log bucket that can store log entries.",
    method: "POST",
    path: "/v2/{parent}/buckets",
    inputSchema: z.object({ parent, bucketId, body: bucketSchema }).strict(),
    handler: (input, client) => client.createBucket(input.parent, input.body as LogBucket, { bucketId: input.bucketId }),
  }),
  defineTool({
    name: "buckets_create_async",
    description: "Creates a log bucket asynchronously, returning a long-running operation.",
    method: "POST",
    path: "/v2/{parent}/buckets:createAsync",
    inputSchema: z.object({ parent, bucketId, body: bucketSchema }).strict(),
    handler: (input, client) => client.createBucketAsync(input.parent, input.body as LogBucket, { bucketId: input.bucketId }),
  }),
  defineTool({
    name: "exclusions_list",
    description: "Lists all exclusions on the _Default sink in a parent resource.",
    method: "GET",
    path: "/v2/{parent}/exclusions",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listExclusions(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "exclusions_create",
    description: "Creates a new exclusion on the _Default sink in a parent resource.",
    method: "POST",
    path: "/v2/{parent}/exclusions",
    inputSchema: z.object({ parent, body: exclusionSchema }).strict(),
    handler: (input, client) => client.createExclusion(input.parent, input.body as LogExclusion),
  }),
  defineTool({
    name: "links_list",
    description: "Lists links on a log bucket.",
    method: "GET",
    path: "/v2/{parent}/links",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listLinks(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "links_create",
    description: "Asynchronously creates a linked BigQuery dataset for a log bucket.",
    method: "POST",
    path: "/v2/{parent}/links",
    inputSchema: z.object({ parent, linkId, body: z.object({ description: z.string().max(8000).optional() }).strict() }).strict(),
    handler: (input, client) => client.createLink(input.parent, input.body as JsonMap, { linkId: input.linkId }),
  }),
  defineTool({
    name: "logs_list",
    description: "Lists the logs in projects, organizations, folders or billing accounts.",
    method: "GET",
    path: "/v2/{parent}/logs",
    inputSchema: z
      .object({
        parent,
        pageSize,
        pageToken,
        resourceNames: z.array(z.string().min(1).max(2048)).max(100).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listLogs(input.parent, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        resourceNames: input.resourceNames,
      }),
  }),
  defineTool({
    name: "metrics_list",
    description: "Lists logs-based metrics in a project.",
    method: "GET",
    path: "/v2/{parent}/metrics",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listMetrics(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "metrics_create",
    description: "Creates a logs-based metric.",
    method: "POST",
    path: "/v2/{parent}/metrics",
    inputSchema: z.object({ parent, body: metricSchema }).strict(),
    handler: (input, client) => client.createMetric(input.parent, input.body as LogMetric),
  }),
  defineTool({
    name: "recent_queries_list",
    description: "Lists recent queries created by the caller.",
    method: "GET",
    path: "/v2/{parent}/recentQueries",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listRecentQueries(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "saved_queries_list",
    description: "Lists saved queries created by the caller.",
    method: "GET",
    path: "/v2/{parent}/savedQueries",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listSavedQueries(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "saved_queries_create",
    description: "Creates a new saved query for the caller.",
    method: "POST",
    path: "/v2/{parent}/savedQueries",
    inputSchema: z.object({ parent, savedQueryId, body: savedQuerySchema }).strict(),
    handler: (input, client) => client.createSavedQuery(input.parent, input.body as SavedQuery, { savedQueryId: input.savedQueryId }),
  }),
  defineTool({
    name: "sinks_list",
    description: "Lists sinks under a parent resource.",
    method: "GET",
    path: "/v2/{parent}/sinks",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listSinks(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "sinks_create",
    description: "Creates a sink that exports log entries to a destination.",
    method: "POST",
    path: "/v2/{parent}/sinks",
    inputSchema: z.object({ parent, uniqueWriterIdentity, customWriterIdentity, body: sinkSchema }).strict(),
    handler: (input, client) =>
      client.createSink(input.parent, input.body as LogSink, {
        uniqueWriterIdentity: input.uniqueWriterIdentity,
        customWriterIdentity: input.customWriterIdentity,
      }),
  }),
  defineTool({
    name: "views_list",
    description: "Lists views on a log bucket.",
    method: "GET",
    path: "/v2/{parent}/views",
    inputSchema: z.object({ parent, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listViews(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "views_create",
    description: "Creates a view over log entries in a log bucket.",
    method: "POST",
    path: "/v2/{parent}/views",
    inputSchema: z.object({ parent, viewId, body: viewSchema }).strict(),
    handler: (input, client) => client.createView(input.parent, input.body as LogView, { viewId: input.viewId }),
  }),
  defineTool({
    name: "sinks_delete",
    description: "Deletes a sink and its unique writer identity service account.",
    method: "DELETE",
    path: "/v2/{sinkName}",
    inputSchema: z.object({ sinkName }).strict(),
    handler: (input, client) => client.deleteSink(input.sinkName),
  }),
  defineTool({
    name: "sinks_get",
    description: "Gets a sink.",
    method: "GET",
    path: "/v2/{sinkName}",
    inputSchema: z.object({ sinkName }).strict(),
    handler: (input, client) => client.getSink(input.sinkName),
  }),
  defineTool({
    name: "sinks_patch",
    description: "Updates the destination and filter of an existing sink.",
    method: "PATCH",
    path: "/v2/{sinkName}",
    inputSchema: z.object({ sinkName, uniqueWriterIdentity, customWriterIdentity, updateMask, body: sinkSchema }).strict(),
    handler: (input, client) =>
      client.patchSink(input.sinkName, input.body as LogSink, {
        uniqueWriterIdentity: input.uniqueWriterIdentity,
        customWriterIdentity: input.customWriterIdentity,
        updateMask: input.updateMask,
      }),
  }),
  defineTool({
    name: "sinks_update",
    description: "Replaces the destination and filter of an existing sink.",
    method: "PUT",
    path: "/v2/{sinkName}",
    inputSchema: z.object({ sinkName, uniqueWriterIdentity, customWriterIdentity, updateMask, body: sinkSchema }).strict(),
    handler: (input, client) =>
      client.updateSink(input.sinkName, input.body as LogSink, {
        uniqueWriterIdentity: input.uniqueWriterIdentity,
        customWriterIdentity: input.customWriterIdentity,
        updateMask: input.updateMask,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: LoggingClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(args, client);
}
