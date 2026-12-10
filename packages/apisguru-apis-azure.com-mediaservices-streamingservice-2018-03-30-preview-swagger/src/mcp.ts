import { z } from "zod";
import {
  ApiError,
  StreamingClient,
  type ApiErrorResponse,
  type LiveEvent,
  type LiveEventActionInput,
  type LiveEventListResult,
  type LiveOutput,
  type LiveOutputListResult,
  type StreamingEndpoint,
  type StreamingEndpointListResult,
  type StreamingEntityScaleUnit,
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

/** Semantic MCP server exposing every operation of the streaming service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-streamingservice-2018-03-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The unique identifier for a Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group within the Azure subscription.");
const accountNameSchema = z.string().min(1).describe("The Media Services account name.");
const liveEventNameSchema = z.string().min(1).max(32).describe("The name of the Live Event.");
const liveOutputNameSchema = z.string().min(1).max(256).describe("The name of the Live Output.");
const streamingEndpointNameSchema = z
  .string()
  .min(1)
  .max(24)
  .describe("The name of the StreamingEndpoint.");
const autoStartSchema = z.boolean().optional().describe("The flag indicates if auto start the Live Event.");

const accountParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    accountName: accountNameSchema,
  })
  .strict();

const liveEventParamsSchema = accountParamsSchema
  .extend({ liveEventName: liveEventNameSchema })
  .strict();

const liveOutputParamsSchema = liveEventParamsSchema
  .extend({ liveOutputName: liveOutputNameSchema })
  .strict();

const streamingEndpointParamsSchema = accountParamsSchema
  .extend({ streamingEndpointName: streamingEndpointNameSchema })
  .strict();

const liveEventBodySchema = z
  .object({
    location: z.string().optional().describe("The Azure Region of the resource."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z.record(z.unknown()).optional().describe("The Live Event properties."),
  })
  .strict();

const liveOutputBodySchema = z
  .object({
    properties: z
      .object({
        archiveWindowLength: z
          .string()
          .min(1)
          .describe("ISO 8601 timespan duration of the archive window length."),
        assetName: z.string().min(1).describe("The asset name."),
        description: z.string().optional().describe("The description of the Live Output."),
        hls: z
          .object({ fragmentsPerTsSegment: z.number().int().optional() })
          .strict()
          .optional()
          .describe("The HLS configuration."),
        manifestName: z.string().optional().describe("The manifest file name."),
        outputSnapTime: z.number().int().optional().describe("The output snapshot time."),
      })
      .strict()
      .describe("The Live Output properties."),
  })
  .strict();

const streamingEndpointBodySchema = z
  .object({
    location: z.string().optional().describe("The Azure Region of the resource."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z.record(z.unknown()).optional().describe("The StreamingEndpoint properties."),
  })
  .strict();

const liveEventCreateSchema = liveEventParamsSchema
  .extend({ autoStart: autoStartSchema, body: liveEventBodySchema })
  .strict();

const liveEventUpdateSchema = liveEventParamsSchema.extend({ body: liveEventBodySchema }).strict();

const liveEventStopSchema = liveEventParamsSchema
  .extend({
    body: z
      .object({ removeOutputsOnStop: z.boolean().optional().describe("The flag indicates if remove LiveOutputs on Stop.") })
      .strict()
      .describe("The LiveEvent action input parameter definition."),
  })
  .strict();

const liveOutputCreateSchema = liveOutputParamsSchema.extend({ body: liveOutputBodySchema }).strict();

const streamingEndpointCreateSchema = streamingEndpointParamsSchema
  .extend({ autoStart: autoStartSchema, body: streamingEndpointBodySchema })
  .strict();

const streamingEndpointUpdateSchema = streamingEndpointParamsSchema
  .extend({ body: streamingEndpointBodySchema })
  .strict();

const streamingEndpointScaleSchema = streamingEndpointParamsSchema
  .extend({
    body: z
      .object({ scaleUnit: z.number().int().optional().describe("The scale unit number of the StreamingEndpoint.") })
      .strict()
      .describe("scale units definition"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function accountOf(parsed: {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
}): { subscriptionId: string; resourceGroupName: string; accountName: string } {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
  };
}

/** Error body type retained for consumers of the generated SDK. */
export type StreamingApiError = ApiErrorResponse;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: StreamingClient): readonly McpTool[] {
  return [
    {
      name: "live_events_list",
      description: "Lists the Live Events in the account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents",
      operationId: "LiveEvents_List",
      inputSchema: accountParamsSchema,
      handler: (input) =>
        run(accountParamsSchema, input, async (parsed): Promise<LiveEventListResult> =>
          client.listLiveEvents(accountOf(parsed))
        ),
    },
    {
      name: "live_events_delete",
      description: "Deletes a Live Event.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
      operationId: "LiveEvents_Delete",
      inputSchema: liveEventParamsSchema,
      handler: (input) =>
        run(liveEventParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteLiveEvent(parsed);
          return null;
        }),
    },
    {
      name: "live_events_get",
      description: "Gets a Live Event.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
      operationId: "LiveEvents_Get",
      inputSchema: liveEventParamsSchema,
      handler: (input) =>
        run(liveEventParamsSchema, input, async (parsed): Promise<LiveEvent> => client.getLiveEvent(parsed)),
    },
    {
      name: "live_events_update",
      description: "Updates a existing Live Event.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
      operationId: "LiveEvents_Update",
      inputSchema: liveEventUpdateSchema,
      handler: (input) =>
        run(liveEventUpdateSchema, input, async (parsed): Promise<LiveEvent> =>
          client.updateLiveEvent(parsed, parsed.body as LiveEvent)
        ),
    },
    {
      name: "live_events_create",
      description: "Creates a Live Event.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}",
      operationId: "LiveEvents_Create",
      inputSchema: liveEventCreateSchema,
      handler: (input) =>
        run(liveEventCreateSchema, input, async (parsed): Promise<LiveEvent> =>
          client.createLiveEvent(parsed, parsed.body as LiveEvent, { autoStart: parsed.autoStart })
        ),
    },
    {
      name: "live_outputs_list",
      description: "Lists the Live Outputs in the Live Event.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs",
      operationId: "LiveOutputs_List",
      inputSchema: liveEventParamsSchema,
      handler: (input) =>
        run(liveEventParamsSchema, input, async (parsed): Promise<LiveOutputListResult> =>
          client.listLiveOutputs(parsed)
        ),
    },
    {
      name: "live_outputs_delete",
      description: "Deletes a Live Output.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}",
      operationId: "LiveOutputs_Delete",
      inputSchema: liveOutputParamsSchema,
      handler: (input) =>
        run(liveOutputParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteLiveOutput(parsed);
          return null;
        }),
    },
    {
      name: "live_outputs_get",
      description: "Gets a Live Output.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}",
      operationId: "LiveOutputs_Get",
      inputSchema: liveOutputParamsSchema,
      handler: (input) =>
        run(liveOutputParamsSchema, input, async (parsed): Promise<LiveOutput> => client.getLiveOutput(parsed)),
    },
    {
      name: "live_outputs_create",
      description: "Creates a Live Output.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/liveOutputs/{liveOutputName}",
      operationId: "LiveOutputs_Create",
      inputSchema: liveOutputCreateSchema,
      handler: (input) =>
        run(liveOutputCreateSchema, input, async (parsed): Promise<LiveOutput> =>
          client.createLiveOutput(parsed, parsed.body as LiveOutput)
        ),
    },
    {
      name: "live_events_reset",
      description: "Resets an existing Live Event.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/reset",
      operationId: "LiveEvents_Reset",
      inputSchema: liveEventParamsSchema,
      handler: (input) =>
        run(liveEventParamsSchema, input, async (parsed): Promise<null> => {
          await client.resetLiveEvent(parsed);
          return null;
        }),
    },
    {
      name: "live_events_start",
      description: "Starts an existing Live Event.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/start",
      operationId: "LiveEvents_Start",
      inputSchema: liveEventParamsSchema,
      handler: (input) =>
        run(liveEventParamsSchema, input, async (parsed): Promise<null> => {
          await client.startLiveEvent(parsed);
          return null;
        }),
    },
    {
      name: "live_events_stop",
      description: "Stops an existing Live Event.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/liveEvents/{liveEventName}/stop",
      operationId: "LiveEvents_Stop",
      inputSchema: liveEventStopSchema,
      handler: (input) =>
        run(liveEventStopSchema, input, async (parsed): Promise<null> => {
          await client.stopLiveEvent(parsed, parsed.body as LiveEventActionInput);
          return null;
        }),
    },
    {
      name: "streaming_endpoints_list",
      description: "Lists the StreamingEndpoints in the account.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints",
      operationId: "StreamingEndpoints_List",
      inputSchema: accountParamsSchema,
      handler: (input) =>
        run(accountParamsSchema, input, async (parsed): Promise<StreamingEndpointListResult> =>
          client.listStreamingEndpoints(accountOf(parsed))
        ),
    },
    {
      name: "streaming_endpoints_delete",
      description: "Deletes a StreamingEndpoint.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
      operationId: "StreamingEndpoints_Delete",
      inputSchema: streamingEndpointParamsSchema,
      handler: (input) =>
        run(streamingEndpointParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteStreamingEndpoint(parsed);
          return null;
        }),
    },
    {
      name: "streaming_endpoints_get",
      description: "Gets a StreamingEndpoint.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
      operationId: "StreamingEndpoints_Get",
      inputSchema: streamingEndpointParamsSchema,
      handler: (input) =>
        run(streamingEndpointParamsSchema, input, async (parsed): Promise<StreamingEndpoint> =>
          client.getStreamingEndpoint(parsed)
        ),
    },
    {
      name: "streaming_endpoints_update",
      description: "Updates a existing StreamingEndpoint.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
      operationId: "StreamingEndpoints_Update",
      inputSchema: streamingEndpointUpdateSchema,
      handler: (input) =>
        run(streamingEndpointUpdateSchema, input, async (parsed): Promise<StreamingEndpoint> =>
          client.updateStreamingEndpoint(parsed, parsed.body as StreamingEndpoint)
        ),
    },
    {
      name: "streaming_endpoints_create",
      description: "Creates a StreamingEndpoint.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}",
      operationId: "StreamingEndpoints_Create",
      inputSchema: streamingEndpointCreateSchema,
      handler: (input) =>
        run(streamingEndpointCreateSchema, input, async (parsed): Promise<StreamingEndpoint> =>
          client.createStreamingEndpoint(parsed, parsed.body as StreamingEndpoint, { autoStart: parsed.autoStart })
        ),
    },
    {
      name: "streaming_endpoints_scale",
      description: "Scales an existing StreamingEndpoint.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/scale",
      operationId: "StreamingEndpoints_Scale",
      inputSchema: streamingEndpointScaleSchema,
      handler: (input) =>
        run(streamingEndpointScaleSchema, input, async (parsed): Promise<null> => {
          await client.scaleStreamingEndpoint(parsed, parsed.body as StreamingEntityScaleUnit);
          return null;
        }),
    },
    {
      name: "streaming_endpoints_start",
      description: "Starts an existing StreamingEndpoint.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/start",
      operationId: "StreamingEndpoints_Start",
      inputSchema: streamingEndpointParamsSchema,
      handler: (input) =>
        run(streamingEndpointParamsSchema, input, async (parsed): Promise<null> => {
          await client.startStreamingEndpoint(parsed);
          return null;
        }),
    },
    {
      name: "streaming_endpoints_stop",
      description: "Stops an existing StreamingEndpoint.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}/streamingEndpoints/{streamingEndpointName}/stop",
      operationId: "StreamingEndpoints_Stop",
      inputSchema: streamingEndpointParamsSchema,
      handler: (input) =>
        run(streamingEndpointParamsSchema, input, async (parsed): Promise<null> => {
          await client.stopStreamingEndpoint(parsed);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: StreamingClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new StreamingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new StreamingClient());
