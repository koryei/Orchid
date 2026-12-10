import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-streamingservice-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Path of an operation, taken from the SDK manifest so parity is exact. */
function endpointPath(operationId: string): string {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return found.path;
}

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription id");
const resourceGroupName = z.string().min(1).describe("The resource group name");
const accountName = z.string().min(1).describe("The Media Services account name");
const liveEventName = z
  .string()
  .min(1)
  .max(32)
  .describe("The Live Event name (1-32 characters)");
const liveOutputName = z
  .string()
  .min(1)
  .max(256)
  .describe("The Live Output name (1-256 characters)");
const streamingEndpointName = z
  .string()
  .min(1)
  .max(24)
  .describe("The Streaming Endpoint name (1-24 characters)");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Override the api-version query parameter (default 2018-07-01)");

const accountFields = { subscriptionId, resourceGroupName, accountName };
const liveEventFields = { ...accountFields, liveEventName };
const liveOutputFields = { ...liveEventFields, liveOutputName };
const streamingEndpointFields = { ...accountFields, streamingEndpointName };

const listSchema = z.object({ ...accountFields, apiVersion }).strict();
const liveEventSchema = z.object({ ...liveEventFields }).strict();
const liveOutputSchema = z.object({ ...liveOutputFields }).strict();
const streamingEndpointSchema = z.object({ ...streamingEndpointFields }).strict();

const tagsSchema = z.record(z.string(), z.string()).describe("Resource tags");

const liveEventBodySchema = z
  .object({
    location: z.string().optional().describe("The Azure region of the resource"),
    tags: tagsSchema.optional(),
    properties: z
      .record(z.string(), z.unknown())
      .optional()
      .describe("Live Event properties (input, encoding, preview, description, ...)"),
  })
  .strict();

const liveOutputBodySchema = z
  .object({
    properties: z
      .object({
        archiveWindowLength: z.string().optional().describe("ISO 8601 archive window length"),
        assetName: z.string().optional().describe("The asset name"),
        description: z.string().optional().describe("The Live Output description"),
        hls: z
          .object({ fragmentsPerTsSegment: z.number().int().optional() })
          .strict()
          .optional()
          .describe("HLS packaging configuration"),
        manifestName: z.string().optional().describe("The manifest file name"),
        outputSnapTime: z.number().int().optional().describe("The output snapshot time"),
      })
      .strict()
      .optional(),
  })
  .strict();

const streamingEndpointBodySchema = z
  .object({
    location: z.string().optional().describe("The Azure region of the resource"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        accessControl: z
          .record(z.string(), z.unknown())
          .optional()
          .describe("Akamai and IP access control settings"),
        availabilitySetName: z.string().optional(),
        cdnEnabled: z.boolean().optional().describe("The CDN enabled flag"),
        cdnProfile: z.string().optional().describe("The CDN profile name"),
        cdnProvider: z.string().optional().describe("The CDN provider name"),
        crossSiteAccessPolicies: z.record(z.string(), z.unknown()).optional(),
        customHostNames: z.array(z.string()).optional(),
        description: z.string().optional(),
        maxCacheAge: z.number().int().optional(),
        scaleUnits: z.number().int().optional().describe("The number of scale units"),
      })
      .strict()
      .optional(),
  })
  .strict();

const liveEventActionInputSchema = z
  .object({
    removeOutputsOnStop: z
      .boolean()
      .optional()
      .describe("Remove the Live Outputs when the Live Event stops"),
  })
  .strict();

const scaleUnitSchema = z
  .object({
    scaleUnit: z.number().int().min(0).describe("The scale unit number of the Streaming Endpoint"),
  })
  .strict();

const autoStart = z
  .boolean()
  .optional()
  .describe("Automatically start the resource on creation");

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "live_events_list",
      description:
        "Lists the Live Events in the Media Services account (GET liveEvents).",
      method: "GET",
      path: endpointPath("LiveEvents_List"),
      operationId: "LiveEvents_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<LiveEventListResult> =>
          client.liveEventsList(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "live_events_delete",
      description:
        "Deletes a Live Event, waiting for the long-running operation to be accepted (DELETE liveEvents/{liveEventName}).",
      method: "DELETE",
      path: endpointPath("LiveEvents_Delete"),
      operationId: "LiveEvents_Delete",
      inputSchema: liveEventSchema,
      handler: (input) =>
        run(liveEventSchema, input, async (parsed): Promise<undefined> => {
          await client.liveEventsDelete(parsed);
          return undefined;
        }),
    },
    {
      name: "live_events_get",
      description: "Gets a Live Event by name (GET liveEvents/{liveEventName}).",
      method: "GET",
      path: endpointPath("LiveEvents_Get"),
      operationId: "LiveEvents_Get",
      inputSchema: liveEventSchema,
      handler: (input) =>
        run(liveEventSchema, input, async (parsed): Promise<LiveEvent> => client.liveEventsGet(parsed)),
    },
    {
      name: "live_events_update",
      description: "Updates an existing Live Event (PATCH liveEvents/{liveEventName}).",
      method: "PATCH",
      path: endpointPath("LiveEvents_Update"),
      operationId: "LiveEvents_Update",
      inputSchema: z.object({ ...liveEventFields, liveEvent: liveEventBodySchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...liveEventFields, liveEvent: liveEventBodySchema }).strict();
        return run(schema, input, async (parsed): Promise<LiveEvent> =>
          client.liveEventsUpdate(parsed, parsed.liveEvent as LiveEvent)
        );
      },
    },
    {
      name: "live_events_create",
      description: "Creates a Live Event (PUT liveEvents/{liveEventName}).",
      method: "PUT",
      path: endpointPath("LiveEvents_Create"),
      operationId: "LiveEvents_Create",
      inputSchema: z
        .object({ ...liveEventFields, liveEvent: liveEventBodySchema, autoStart })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...liveEventFields, liveEvent: liveEventBodySchema, autoStart })
          .strict();
        return run(schema, input, async (parsed): Promise<LiveEvent> =>
          client.liveEventsCreate(parsed, parsed.liveEvent as LiveEvent, {
            autoStart: parsed.autoStart,
          })
        );
      },
    },
    {
      name: "live_outputs_list",
      description:
        "Lists the Live Outputs of a Live Event (GET liveEvents/{liveEventName}/liveOutputs).",
      method: "GET",
      path: endpointPath("LiveOutputs_List"),
      operationId: "LiveOutputs_List",
      inputSchema: z.object({ ...liveEventFields, apiVersion }).strict(),
      handler: (input) => {
        const schema = z.object({ ...liveEventFields, apiVersion }).strict();
        return run(schema, input, async (parsed): Promise<LiveOutputListResult> =>
          client.liveOutputsList(parsed, { apiVersion: parsed.apiVersion })
        );
      },
    },
    {
      name: "live_outputs_delete",
      description:
        "Deletes a Live Output from a Live Event (DELETE liveOutputs/{liveOutputName}).",
      method: "DELETE",
      path: endpointPath("LiveOutputs_Delete"),
      operationId: "LiveOutputs_Delete",
      inputSchema: liveOutputSchema,
      handler: (input) =>
        run(liveOutputSchema, input, async (parsed): Promise<undefined> => {
          await client.liveOutputsDelete(parsed);
          return undefined;
        }),
    },
    {
      name: "live_outputs_get",
      description: "Gets a Live Output by name (GET liveOutputs/{liveOutputName}).",
      method: "GET",
      path: endpointPath("LiveOutputs_Get"),
      operationId: "LiveOutputs_Get",
      inputSchema: liveOutputSchema,
      handler: (input) =>
        run(liveOutputSchema, input, async (parsed): Promise<LiveOutput> =>
          client.liveOutputsGet(parsed)
        ),
    },
    {
      name: "live_outputs_create",
      description: "Creates a Live Output on a Live Event (PUT liveOutputs/{liveOutputName}).",
      method: "PUT",
      path: endpointPath("LiveOutputs_Create"),
      operationId: "LiveOutputs_Create",
      inputSchema: z.object({ ...liveOutputFields, liveOutput: liveOutputBodySchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...liveOutputFields, liveOutput: liveOutputBodySchema }).strict();
        return run(schema, input, async (parsed): Promise<LiveOutput> =>
          client.liveOutputsCreate(parsed, parsed.liveOutput as LiveOutput)
        );
      },
    },
    {
      name: "live_events_reset",
      description: "Resets an existing Live Event (POST liveEvents/{liveEventName}/reset).",
      method: "POST",
      path: endpointPath("LiveEvents_Reset"),
      operationId: "LiveEvents_Reset",
      inputSchema: liveEventSchema,
      handler: (input) =>
        run(liveEventSchema, input, async (parsed): Promise<undefined> => {
          await client.liveEventsReset(parsed);
          return undefined;
        }),
    },
    {
      name: "live_events_start",
      description: "Starts an existing Live Event (POST liveEvents/{liveEventName}/start).",
      method: "POST",
      path: endpointPath("LiveEvents_Start"),
      operationId: "LiveEvents_Start",
      inputSchema: liveEventSchema,
      handler: (input) =>
        run(liveEventSchema, input, async (parsed): Promise<undefined> => {
          await client.liveEventsStart(parsed);
          return undefined;
        }),
    },
    {
      name: "live_events_stop",
      description: "Stops an existing Live Event (POST liveEvents/{liveEventName}/stop).",
      method: "POST",
      path: endpointPath("LiveEvents_Stop"),
      operationId: "LiveEvents_Stop",
      inputSchema: z.object({ ...liveEventFields, action: liveEventActionInputSchema }).strict(),
      handler: (input) => {
        const schema = z
          .object({ ...liveEventFields, action: liveEventActionInputSchema })
          .strict();
        return run(schema, input, async (parsed): Promise<undefined> => {
          await client.liveEventsStop(parsed, parsed.action as LiveEventActionInput);
          return undefined;
        });
      },
    },
    {
      name: "streaming_endpoints_list",
      description:
        "Lists the Streaming Endpoints in the Media Services account (GET streamingEndpoints).",
      method: "GET",
      path: endpointPath("StreamingEndpoints_List"),
      operationId: "StreamingEndpoints_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<StreamingEndpointListResult> =>
          client.streamingEndpointsList(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "streaming_endpoints_delete",
      description:
        "Deletes a Streaming Endpoint (DELETE streamingEndpoints/{streamingEndpointName}).",
      method: "DELETE",
      path: endpointPath("StreamingEndpoints_Delete"),
      operationId: "StreamingEndpoints_Delete",
      inputSchema: streamingEndpointSchema,
      handler: (input) =>
        run(streamingEndpointSchema, input, async (parsed): Promise<undefined> => {
          await client.streamingEndpointsDelete(parsed);
          return undefined;
        }),
    },
    {
      name: "streaming_endpoints_get",
      description: "Gets a Streaming Endpoint by name (GET streamingEndpoints/{name}).",
      method: "GET",
      path: endpointPath("StreamingEndpoints_Get"),
      operationId: "StreamingEndpoints_Get",
      inputSchema: streamingEndpointSchema,
      handler: (input) =>
        run(streamingEndpointSchema, input, async (parsed): Promise<StreamingEndpoint> =>
          client.streamingEndpointsGet(parsed)
        ),
    },
    {
      name: "streaming_endpoints_update",
      description: "Updates an existing Streaming Endpoint (PATCH streamingEndpoints/{name}).",
      method: "PATCH",
      path: endpointPath("StreamingEndpoints_Update"),
      operationId: "StreamingEndpoints_Update",
      inputSchema: z
        .object({ ...streamingEndpointFields, streamingEndpoint: streamingEndpointBodySchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ ...streamingEndpointFields, streamingEndpoint: streamingEndpointBodySchema })
          .strict();
        return run(schema, input, async (parsed): Promise<StreamingEndpoint> =>
          client.streamingEndpointsUpdate(parsed, parsed.streamingEndpoint as StreamingEndpoint)
        );
      },
    },
    {
      name: "streaming_endpoints_create",
      description: "Creates a Streaming Endpoint (PUT streamingEndpoints/{name}).",
      method: "PUT",
      path: endpointPath("StreamingEndpoints_Create"),
      operationId: "StreamingEndpoints_Create",
      inputSchema: z
        .object({
          ...streamingEndpointFields,
          streamingEndpoint: streamingEndpointBodySchema,
          autoStart,
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            ...streamingEndpointFields,
            streamingEndpoint: streamingEndpointBodySchema,
            autoStart,
          })
          .strict();
        return run(schema, input, async (parsed): Promise<StreamingEndpoint> =>
          client.streamingEndpointsCreate(parsed, parsed.streamingEndpoint as StreamingEndpoint, {
            autoStart: parsed.autoStart,
          })
        );
      },
    },
    {
      name: "streaming_endpoints_scale",
      description:
        "Scales an existing Streaming Endpoint (POST streamingEndpoints/{name}/scale).",
      method: "POST",
      path: endpointPath("StreamingEndpoints_Scale"),
      operationId: "StreamingEndpoints_Scale",
      inputSchema: z.object({ ...streamingEndpointFields, scale: scaleUnitSchema }).strict(),
      handler: (input) => {
        const schema = z.object({ ...streamingEndpointFields, scale: scaleUnitSchema }).strict();
        return run(schema, input, async (parsed): Promise<undefined> => {
          await client.streamingEndpointsScale(parsed, parsed.scale as StreamingEntityScaleUnit);
          return undefined;
        });
      },
    },
    {
      name: "streaming_endpoints_start",
      description: "Starts an existing Streaming Endpoint (POST streamingEndpoints/{name}/start).",
      method: "POST",
      path: endpointPath("StreamingEndpoints_Start"),
      operationId: "StreamingEndpoints_Start",
      inputSchema: streamingEndpointSchema,
      handler: (input) =>
        run(streamingEndpointSchema, input, async (parsed): Promise<undefined> => {
          await client.streamingEndpointsStart(parsed);
          return undefined;
        }),
    },
    {
      name: "streaming_endpoints_stop",
      description: "Stops an existing Streaming Endpoint (POST streamingEndpoints/{name}/stop).",
      method: "POST",
      path: endpointPath("StreamingEndpoints_Stop"),
      operationId: "StreamingEndpoints_Stop",
      inputSchema: streamingEndpointSchema,
      handler: (input) =>
        run(streamingEndpointSchema, input, async (parsed): Promise<undefined> => {
          await client.streamingEndpointsStop(parsed);
          return undefined;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
