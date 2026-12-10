import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApiResult,
  type QueryValue,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of AWS IoT Analytics. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-iotanalytics-2017-11-27-openapi";
const SERVER_VERSION = "0.0.1";

const name = z.string().min(1).max(128);
const tag = z.object({ key: z.string().min(1).max(256), value: z.string().min(1).max(256) }).strict();
const tagList = z.array(tag).min(1).max(50);
const nextToken = z.string().optional();
const maxResults = z.number().int().min(1).max(250).optional();
const versionId = z.string().min(7).max(36).optional();
const includeStatistics = z.boolean().optional();
const timestamp = z.string().optional();
const resourceArn = z.string().min(20).max(2048);
const message = z.object({ messageId: z.string().min(1).max(128), payload: z.string() }).strict();
const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: JSON.stringify(data ?? null) }] };
}

function errorResult(error: unknown): McpToolResult {
  const text = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${text}` : text }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function compact(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

function queryOf(record: Record<string, QueryValue>): Record<string, QueryValue> {
  return record;
}

function tool<Schema extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  schema: Schema;
  call: (sdk: OrchidClient, parsed: z.infer<Schema>) => Promise<ApiResult>;
}): (sdk: OrchidClient) => McpTool<Schema> {
  return (sdk) => ({
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.schema,
    handler: (input) => run(config.schema, input, (parsed) => config.call(sdk, parsed)),
  });
}

const TOOL_DEFINITIONS: readonly ((sdk: OrchidClient) => McpTool)[] = [
  tool({
    name: "batch_put_message",
    description: "Sends messages to a channel (POST /messages/batch).",
    method: "POST",
    path: "/messages/batch",
    operationId: "BatchPutMessage",
    schema: z
      .object({ channelName: name, messages: z.array(message).min(1) })
      .strict(),
    call: (c, p) => c.request("POST", "/messages/batch", { body: { channelName: p.channelName, messages: p.messages } }),
  }),
  tool({
    name: "cancel_pipeline_reprocessing",
    description: "Cancels the reprocessing of data through a pipeline.",
    method: "DELETE",
    path: "/pipelines/{pipelineName}/reprocessing/{reprocessingId}",
    operationId: "CancelPipelineReprocessing",
    schema: z.object({ pipelineName: name, reprocessingId: z.string().min(1) }).strict(),
    call: (c, p) =>
      c.request("DELETE", "/pipelines/{pipelineName}/reprocessing/{reprocessingId}", {
        pathParams: { pipelineName: p.pipelineName, reprocessingId: p.reprocessingId },
      }),
  }),
  tool({
    name: "create_channel",
    description: "Creates a channel that archives raw messages from an MQTT topic.",
    method: "POST",
    path: "/channels",
    operationId: "CreateChannel",
    schema: z
      .object({
        channelName: name,
        channelStorage: z.unknown().optional(),
        retentionPeriod: z.unknown().optional(),
        tags: tagList.optional(),
      })
      .strict(),
    call: (c, p) =>
      c.request("POST", "/channels", {
        body: compact({
          channelName: p.channelName,
          channelStorage: p.channelStorage,
          retentionPeriod: p.retentionPeriod,
          tags: p.tags,
        }),
      }),
  }),
  tool({
    name: "list_channels",
    description: "Retrieves a list of channels.",
    method: "GET",
    path: "/channels",
    operationId: "ListChannels",
    schema: z.object({ nextToken, maxResults }).strict(),
    call: (c, p) => c.request("GET", "/channels", { query: queryOf({ nextToken: p.nextToken, maxResults: p.maxResults }) }),
  }),
  tool({
    name: "create_dataset",
    description: "Creates the skeleton of a dataset populated by a query or container action.",
    method: "POST",
    path: "/datasets",
    operationId: "CreateDataset",
    schema: z
      .object({
        datasetName: name,
        actions: z.array(z.unknown()).min(1).max(1),
        triggers: z.array(z.unknown()).min(0).max(5).optional(),
        contentDeliveryRules: z.array(z.unknown()).min(0).max(20).optional(),
        retentionPeriod: z.unknown().optional(),
        versioningConfiguration: z.unknown().optional(),
        tags: tagList.optional(),
        lateDataRules: z.array(z.unknown()).min(1).max(1).optional(),
      })
      .strict(),
    call: (c, p) =>
      c.request("POST", "/datasets", {
        body: compact({
          datasetName: p.datasetName,
          actions: p.actions,
          triggers: p.triggers,
          contentDeliveryRules: p.contentDeliveryRules,
          retentionPeriod: p.retentionPeriod,
          versioningConfiguration: p.versioningConfiguration,
          tags: p.tags,
          lateDataRules: p.lateDataRules,
        }),
      }),
  }),
  tool({
    name: "list_datasets",
    description: "Retrieves information about datasets.",
    method: "GET",
    path: "/datasets",
    operationId: "ListDatasets",
    schema: z.object({ nextToken, maxResults }).strict(),
    call: (c, p) => c.request("GET", "/datasets", { query: queryOf({ nextToken: p.nextToken, maxResults: p.maxResults }) }),
  }),
  tool({
    name: "create_dataset_content",
    description: "Creates the content of a dataset by applying its query or container action.",
    method: "POST",
    path: "/datasets/{datasetName}/content",
    operationId: "CreateDatasetContent",
    schema: z.object({ datasetName: name, versionId }).strict(),
    call: (c, p) =>
      c.request("POST", "/datasets/{datasetName}/content", {
        pathParams: { datasetName: p.datasetName },
        body: compact({ versionId: p.versionId }),
      }),
  }),
  tool({
    name: "delete_dataset_content",
    description: "Deletes the content of the specified dataset.",
    method: "DELETE",
    path: "/datasets/{datasetName}/content",
    operationId: "DeleteDatasetContent",
    schema: z.object({ datasetName: name, versionId }).strict(),
    call: (c, p) =>
      c.request("DELETE", "/datasets/{datasetName}/content", {
        pathParams: { datasetName: p.datasetName },
        query: queryOf({ versionId: p.versionId }),
      }),
  }),
  tool({
    name: "get_dataset_content",
    description: "Retrieves the contents of a dataset as presigned URIs.",
    method: "GET",
    path: "/datasets/{datasetName}/content",
    operationId: "GetDatasetContent",
    schema: z.object({ datasetName: name, versionId }).strict(),
    call: (c, p) =>
      c.request("GET", "/datasets/{datasetName}/content", {
        pathParams: { datasetName: p.datasetName },
        query: queryOf({ versionId: p.versionId }),
      }),
  }),
  tool({
    name: "create_datastore",
    description: "Creates a data store, a repository for messages.",
    method: "POST",
    path: "/datastores",
    operationId: "CreateDatastore",
    schema: z
      .object({
        datastoreName: name,
        datastoreStorage: z.unknown().optional(),
        retentionPeriod: z.unknown().optional(),
        tags: tagList.optional(),
        fileFormatConfiguration: z.unknown().optional(),
        datastorePartitions: z.unknown().optional(),
      })
      .strict(),
    call: (c, p) =>
      c.request("POST", "/datastores", {
        body: compact({
          datastoreName: p.datastoreName,
          datastoreStorage: p.datastoreStorage,
          retentionPeriod: p.retentionPeriod,
          tags: p.tags,
          fileFormatConfiguration: p.fileFormatConfiguration,
          datastorePartitions: p.datastorePartitions,
        }),
      }),
  }),
  tool({
    name: "list_datastores",
    description: "Retrieves a list of data stores.",
    method: "GET",
    path: "/datastores",
    operationId: "ListDatastores",
    schema: z.object({ nextToken, maxResults }).strict(),
    call: (c, p) =>
      c.request("GET", "/datastores", { query: queryOf({ nextToken: p.nextToken, maxResults: p.maxResults }) }),
  }),
  tool({
    name: "create_pipeline",
    description: "Creates a pipeline that consumes messages from a channel.",
    method: "POST",
    path: "/pipelines",
    operationId: "CreatePipeline",
    schema: z
      .object({ pipelineName: name, pipelineActivities: z.array(z.unknown()).min(1).max(25), tags: tagList.optional() })
      .strict(),
    call: (c, p) =>
      c.request("POST", "/pipelines", {
        body: compact({
          pipelineName: p.pipelineName,
          pipelineActivities: p.pipelineActivities,
          tags: p.tags,
        }),
      }),
  }),
  tool({
    name: "list_pipelines",
    description: "Retrieves a list of pipelines.",
    method: "GET",
    path: "/pipelines",
    operationId: "ListPipelines",
    schema: z.object({ nextToken, maxResults }).strict(),
    call: (c, p) =>
      c.request("GET", "/pipelines", { query: queryOf({ nextToken: p.nextToken, maxResults: p.maxResults }) }),
  }),
  tool({
    name: "delete_channel",
    description: "Deletes the specified channel.",
    method: "DELETE",
    path: "/channels/{channelName}",
    operationId: "DeleteChannel",
    schema: z.object({ channelName: name }).strict(),
    call: (c, p) => c.request("DELETE", "/channels/{channelName}", { pathParams: { channelName: p.channelName } }),
  }),
  tool({
    name: "describe_channel",
    description: "Retrieves information about a channel.",
    method: "GET",
    path: "/channels/{channelName}",
    operationId: "DescribeChannel",
    schema: z.object({ channelName: name, includeStatistics }).strict(),
    call: (c, p) =>
      c.request("GET", "/channels/{channelName}", {
        pathParams: { channelName: p.channelName },
        query: queryOf({ includeStatistics: p.includeStatistics }),
      }),
  }),
  tool({
    name: "update_channel",
    description: "Used to update the settings of a channel.",
    method: "PUT",
    path: "/channels/{channelName}",
    operationId: "UpdateChannel",
    schema: z
      .object({
        channelName: name,
        channelStorage: z.unknown().optional(),
        retentionPeriod: z.unknown().optional(),
      })
      .strict(),
    call: (c, p) =>
      c.request("PUT", "/channels/{channelName}", {
        pathParams: { channelName: p.channelName },
        body: compact({ channelStorage: p.channelStorage, retentionPeriod: p.retentionPeriod }),
      }),
  }),
  tool({
    name: "delete_dataset",
    description: "Deletes the specified dataset.",
    method: "DELETE",
    path: "/datasets/{datasetName}",
    operationId: "DeleteDataset",
    schema: z.object({ datasetName: name }).strict(),
    call: (c, p) => c.request("DELETE", "/datasets/{datasetName}", { pathParams: { datasetName: p.datasetName } }),
  }),
  tool({
    name: "describe_dataset",
    description: "Retrieves information about a dataset.",
    method: "GET",
    path: "/datasets/{datasetName}",
    operationId: "DescribeDataset",
    schema: z.object({ datasetName: name }).strict(),
    call: (c, p) => c.request("GET", "/datasets/{datasetName}", { pathParams: { datasetName: p.datasetName } }),
  }),
  tool({
    name: "update_dataset",
    description: "Updates the settings of a dataset.",
    method: "PUT",
    path: "/datasets/{datasetName}",
    operationId: "UpdateDataset",
    schema: z
      .object({
        datasetName: name,
        actions: z.array(z.unknown()).min(1).max(1),
        triggers: z.array(z.unknown()).min(0).max(5).optional(),
        contentDeliveryRules: z.array(z.unknown()).min(0).max(20).optional(),
        retentionPeriod: z.unknown().optional(),
        versioningConfiguration: z.unknown().optional(),
        lateDataRules: z.array(z.unknown()).min(1).max(1).optional(),
      })
      .strict(),
    call: (c, p) =>
      c.request("PUT", "/datasets/{datasetName}", {
        pathParams: { datasetName: p.datasetName },
        body: compact({
          actions: p.actions,
          triggers: p.triggers,
          contentDeliveryRules: p.contentDeliveryRules,
          retentionPeriod: p.retentionPeriod,
          versioningConfiguration: p.versioningConfiguration,
          lateDataRules: p.lateDataRules,
        }),
      }),
  }),
  tool({
    name: "delete_datastore",
    description: "Deletes the specified data store.",
    method: "DELETE",
    path: "/datastores/{datastoreName}",
    operationId: "DeleteDatastore",
    schema: z.object({ datastoreName: name }).strict(),
    call: (c, p) =>
      c.request("DELETE", "/datastores/{datastoreName}", { pathParams: { datastoreName: p.datastoreName } }),
  }),
  tool({
    name: "describe_datastore",
    description: "Retrieves information about a data store.",
    method: "GET",
    path: "/datastores/{datastoreName}",
    operationId: "DescribeDatastore",
    schema: z.object({ datastoreName: name, includeStatistics }).strict(),
    call: (c, p) =>
      c.request("GET", "/datastores/{datastoreName}", {
        pathParams: { datastoreName: p.datastoreName },
        query: queryOf({ includeStatistics: p.includeStatistics }),
      }),
  }),
  tool({
    name: "update_datastore",
    description: "Used to update the settings of a data store.",
    method: "PUT",
    path: "/datastores/{datastoreName}",
    operationId: "UpdateDatastore",
    schema: z
      .object({
        datastoreName: name,
        retentionPeriod: z.unknown().optional(),
        datastoreStorage: z.unknown().optional(),
        fileFormatConfiguration: z.unknown().optional(),
      })
      .strict(),
    call: (c, p) =>
      c.request("PUT", "/datastores/{datastoreName}", {
        pathParams: { datastoreName: p.datastoreName },
        body: compact({
          retentionPeriod: p.retentionPeriod,
          datastoreStorage: p.datastoreStorage,
          fileFormatConfiguration: p.fileFormatConfiguration,
        }),
      }),
  }),
  tool({
    name: "delete_pipeline",
    description: "Deletes the specified pipeline.",
    method: "DELETE",
    path: "/pipelines/{pipelineName}",
    operationId: "DeletePipeline",
    schema: z.object({ pipelineName: name }).strict(),
    call: (c, p) => c.request("DELETE", "/pipelines/{pipelineName}", { pathParams: { pipelineName: p.pipelineName } }),
  }),
  tool({
    name: "describe_pipeline",
    description: "Retrieves information about a pipeline.",
    method: "GET",
    path: "/pipelines/{pipelineName}",
    operationId: "DescribePipeline",
    schema: z.object({ pipelineName: name }).strict(),
    call: (c, p) => c.request("GET", "/pipelines/{pipelineName}", { pathParams: { pipelineName: p.pipelineName } }),
  }),
  tool({
    name: "update_pipeline",
    description: "Updates the settings of a pipeline.",
    method: "PUT",
    path: "/pipelines/{pipelineName}",
    operationId: "UpdatePipeline",
    schema: z.object({ pipelineName: name, pipelineActivities: z.array(z.unknown()).min(1).max(25) }).strict(),
    call: (c, p) =>
      c.request("PUT", "/pipelines/{pipelineName}", {
        pathParams: { pipelineName: p.pipelineName },
        body: { pipelineActivities: p.pipelineActivities },
      }),
  }),
  tool({
    name: "describe_logging_options",
    description: "Retrieves the current settings of the IoT Analytics logging options.",
    method: "GET",
    path: "/logging",
    operationId: "DescribeLoggingOptions",
    schema: emptySchema,
    call: (c) => c.request("GET", "/logging"),
  }),
  tool({
    name: "put_logging_options",
    description: "Sets or updates the IoT Analytics logging options.",
    method: "PUT",
    path: "/logging",
    operationId: "PutLoggingOptions",
    schema: z
      .object({
        loggingOptions: z
          .object({ roleArn: z.string().min(20).max(2048), level: z.literal("ERROR"), enabled: z.boolean() })
          .strict(),
      })
      .strict(),
    call: (c, p) => c.request("PUT", "/logging", { body: { loggingOptions: p.loggingOptions } }),
  }),
  tool({
    name: "list_dataset_contents",
    description: "Lists information about dataset contents that have been created.",
    method: "GET",
    path: "/datasets/{datasetName}/contents",
    operationId: "ListDatasetContents",
    schema: z
      .object({
        datasetName: name,
        nextToken,
        maxResults,
        scheduledOnOrAfter: timestamp,
        scheduledBefore: timestamp,
      })
      .strict(),
    call: (c, p) =>
      c.request("GET", "/datasets/{datasetName}/contents", {
        pathParams: { datasetName: p.datasetName },
        query: queryOf({
          nextToken: p.nextToken,
          maxResults: p.maxResults,
          scheduledOnOrAfter: p.scheduledOnOrAfter,
          scheduledBefore: p.scheduledBefore,
        }),
      }),
  }),
  tool({
    name: "list_tags_for_resource",
    description: "Lists the tags assigned to a resource.",
    method: "GET",
    path: "/tags#resourceArn",
    operationId: "ListTagsForResource",
    schema: z.object({ resourceArn }).strict(),
    call: (c, p) => c.request("GET", "/tags#resourceArn", { query: { resourceArn: p.resourceArn } }),
  }),
  tool({
    name: "tag_resource",
    description: "Adds to or modifies the tags of the given resource.",
    method: "POST",
    path: "/tags#resourceArn",
    operationId: "TagResource",
    schema: z.object({ resourceArn, tags: tagList }).strict(),
    call: (c, p) =>
      c.request("POST", "/tags#resourceArn", { query: { resourceArn: p.resourceArn }, body: { tags: p.tags } }),
  }),
  tool({
    name: "run_pipeline_activity",
    description: "Simulates the results of running a pipeline activity on a message payload.",
    method: "POST",
    path: "/pipelineactivities/run",
    operationId: "RunPipelineActivity",
    schema: z
      .object({ pipelineActivity: z.record(z.unknown()), payloads: z.array(z.string()).min(1).max(10) })
      .strict(),
    call: (c, p) =>
      c.request("POST", "/pipelineactivities/run", {
        body: { pipelineActivity: p.pipelineActivity, payloads: p.payloads },
      }),
  }),
  tool({
    name: "sample_channel_data",
    description: "Retrieves a sample of messages from a channel.",
    method: "GET",
    path: "/channels/{channelName}/sample",
    operationId: "SampleChannelData",
    schema: z
      .object({
        channelName: name,
        maxMessages: z.number().int().min(1).max(10).optional(),
        startTime: timestamp,
        endTime: timestamp,
      })
      .strict(),
    call: (c, p) =>
      c.request("GET", "/channels/{channelName}/sample", {
        pathParams: { channelName: p.channelName },
        query: queryOf({ maxMessages: p.maxMessages, startTime: p.startTime, endTime: p.endTime }),
      }),
  }),
  tool({
    name: "start_pipeline_reprocessing",
    description: "Starts the reprocessing of raw message data through a pipeline.",
    method: "POST",
    path: "/pipelines/{pipelineName}/reprocessing",
    operationId: "StartPipelineReprocessing",
    schema: z
      .object({
        pipelineName: name,
        startTime: timestamp,
        endTime: timestamp,
        channelMessages: z.unknown().optional(),
      })
      .strict(),
    call: (c, p) =>
      c.request("POST", "/pipelines/{pipelineName}/reprocessing", {
        pathParams: { pipelineName: p.pipelineName },
        body: compact({ startTime: p.startTime, endTime: p.endTime, channelMessages: p.channelMessages }),
      }),
  }),
  tool({
    name: "untag_resource",
    description: "Removes the given tags from a resource.",
    method: "DELETE",
    path: "/tags#resourceArn&tagKeys",
    operationId: "UntagResource",
    schema: z.object({ resourceArn, tagKeys: z.array(z.string().min(1).max(256)).min(1).max(50) }).strict(),
    call: (c, p) =>
      c.request("DELETE", "/tags#resourceArn&tagKeys", {
        query: { resourceArn: p.resourceArn, tagKeys: p.tagKeys },
      }),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(sdk: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((build) => build(sdk));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(sdk: OrchidClient): McpServer {
  const tools = createMcpTools(sdk);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (toolName, input) => {
      const found = tools.find((entry) => entry.name === toolName);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
