import { z } from "zod";
import {
  ApiError,
  MediaStreamingClient,
  type AccountScope,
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

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-streamingservice-2019-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_ROOT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaservices/{accountName}";
const LIVE_EVENTS = `${ACCOUNT_ROOT}/liveEvents`;
const LIVE_EVENT = `${LIVE_EVENTS}/{liveEventName}`;
const LIVE_OUTPUTS = `${LIVE_EVENT}/liveOutputs`;
const LIVE_OUTPUT = `${LIVE_OUTPUTS}/{liveOutputName}`;
const STREAMING_ENDPOINTS = `${ACCOUNT_ROOT}/streamingEndpoints`;
const STREAMING_ENDPOINT = `${STREAMING_ENDPOINTS}/{streamingEndpointName}`;

const subscriptionIdSchema = z.string().min(1).describe("The unique identifier for an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription.");
const accountNameSchema = z.string().min(1).describe("The Media Services account name.");
const liveEventNameSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[a-zA-Z0-9]+(-*[a-zA-Z0-9])*$/)
  .describe("The name of the Live Event.");
const liveOutputNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^([a-zA-Z0-9])+(-*[a-zA-Z0-9])*$/)
  .describe("The name of the Live Output.");
const streamingEndpointNameSchema = z
  .string()
  .min(1)
  .max(24)
  .regex(/^[a-zA-Z0-9]+(-*[a-zA-Z0-9])*$/)
  .describe("The name of the StreamingEndpoint.");
const autoStartSchema = z
  .boolean()
  .optional()
  .describe("The flag indicates if the resource should be automatically started on creation.");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
};

const crossSiteAccessPoliciesSchema = z
  .object({
    clientAccessPolicy: z.string().optional().describe("The content of clientaccesspolicy.xml used by Silverlight."),
    crossDomainPolicy: z.string().optional().describe("The content of crossdomain.xml used by Silverlight."),
  })
  .strict();

const ipRangeSchema = z
  .object({
    address: z.string().optional().describe("The IP address."),
    name: z.string().optional().describe("The friendly name for the IP address range."),
    subnetPrefixLength: z.number().int().optional().describe("The subnet mask prefix length (CIDR)."),
  })
  .strict();

const ipAccessControlSchema = z
  .object({
    allow: z.array(ipRangeSchema).optional().describe("The IP allow list."),
  })
  .strict();

const liveEventEndpointSchema = z
  .object({
    protocol: z.string().optional().describe("The endpoint protocol."),
    url: z.string().optional().describe("The endpoint URL."),
  })
  .strict();

const liveEventInputSchema = z
  .object({
    accessToken: z.string().optional().describe("A unique identifier for a stream."),
    endpoints: z.array(liveEventEndpointSchema).optional().describe("The input endpoints for the Live Event."),
    keyFrameIntervalDuration: z.string().optional().describe("ISO 8601 key frame interval duration."),
    streamingProtocol: z
      .enum(["FragmentedMP4", "RTMP"])
      .optional()
      .describe("The streaming protocol for the Live Event."),
  })
  .strict();

const liveEventEncodingSchema = z
  .object({
    encodingType: z.enum(["None", "Basic", "Standard", "Premium1080p"]).optional().describe("The encoding type."),
    presetName: z.string().optional().describe("The encoding preset name."),
  })
  .strict();

const liveEventPreviewSchema = z
  .object({
    accessControl: z
      .object({ ip: ipAccessControlSchema.optional() })
      .strict()
      .optional()
      .describe("The IP access control for Live Event preview."),
    alternativeMediaId: z.string().optional().describe("An alternative media identifier for the preview."),
    endpoints: z.array(liveEventEndpointSchema).optional().describe("The endpoints for preview."),
    previewLocator: z.string().optional().describe("The identifier of the preview locator in Guid format."),
    streamingPolicyName: z.string().optional().describe("The name of the streaming policy used for preview."),
  })
  .strict();

const liveEventInputTrackSelectionSchema = z
  .object({
    operation: z.string().optional().describe("Comparing operation."),
    property: z.string().optional().describe("Property name to select."),
    value: z.string().optional().describe("Property value to select."),
  })
  .strict();

const liveEventTranscriptionSchema = z
  .object({
    inputTrackSelection: z.array(liveEventInputTrackSelectionSchema).optional(),
    language: z.string().optional().describe("The locale of the spoken language in the audio track."),
    outputTranscriptionTrack: z
      .object({ trackName: z.string().optional().describe("The output track name.") })
      .strict()
      .optional(),
  })
  .strict();

const liveEventPropertiesSchema = z
  .object({
    crossSiteAccessPolicies: crossSiteAccessPoliciesSchema.optional(),
    description: z.string().optional().describe("The Live Event description."),
    encoding: liveEventEncodingSchema.optional(),
    input: liveEventInputSchema.optional().describe("The Live Event input."),
    preview: liveEventPreviewSchema.optional(),
    streamOptions: z.array(z.enum(["Default", "LowLatency"])).optional(),
    transcriptions: z.array(liveEventTranscriptionSchema).optional(),
    vanityUrl: z.boolean().optional().describe("Specifies whether to use a vanity url."),
  })
  .strict();

const liveEventSchema: z.ZodType<LiveEvent> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    location: z.string().optional().describe("The Azure Region of the resource."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: liveEventPropertiesSchema.optional(),
  })
  .strict();

const hlsSchema = z
  .object({
    fragmentsPerTsSegment: z.number().int().optional().describe("Fragments per HLS segment."),
  })
  .strict();

const liveOutputPropertiesSchema = z
  .object({
    archiveWindowLength: z.string().describe("ISO 8601 archive window length."),
    assetName: z.string().describe("The asset name."),
    description: z.string().optional().describe("The description of the Live Output."),
    hls: hlsSchema.optional(),
    manifestName: z.string().optional().describe("The manifest file name."),
    outputSnapTime: z.number().int().optional().describe("The output snapshot time."),
  })
  .strict();

const liveOutputSchema: z.ZodType<LiveOutput> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: liveOutputPropertiesSchema.optional(),
  })
  .strict();

const akamaiKeySchema = z
  .object({
    base64Key: z.string().optional().describe("The authentication key."),
    expiration: z.string().optional().describe("The expiration time of the authentication key."),
    identifier: z.string().optional().describe("Identifier of the key."),
  })
  .strict();

const streamingEndpointAccessControlSchema = z
  .object({
    akamai: z
      .object({
        akamaiSignatureHeaderAuthenticationKeyList: z.array(akamaiKeySchema).optional(),
      })
      .strict()
      .optional(),
    ip: ipAccessControlSchema.optional(),
  })
  .strict();

const streamingEndpointPropertiesSchema = z
  .object({
    accessControl: streamingEndpointAccessControlSchema.optional(),
    availabilitySetName: z.string().optional().describe("The name of the AvailabilitySet."),
    cdnEnabled: z.boolean().optional().describe("The CDN enabled flag."),
    cdnProfile: z.string().optional().describe("The CDN profile name."),
    cdnProvider: z.string().optional().describe("The CDN provider name."),
    crossSiteAccessPolicies: crossSiteAccessPoliciesSchema.optional(),
    customHostNames: z.array(z.string()).optional().describe("The custom host names."),
    description: z.string().optional().describe("The StreamingEndpoint description."),
    maxCacheAge: z.number().int().optional().describe("Max cache age."),
    scaleUnits: z.number().int().describe("The number of scale units."),
  })
  .strict();

const streamingEndpointSchema: z.ZodType<StreamingEndpoint> = z
  .object({
    id: z.string().optional().describe("Fully qualified resource ID for the resource."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    location: z.string().optional().describe("The Azure Region of the resource."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: streamingEndpointPropertiesSchema.optional(),
  })
  .strict();

const liveEventActionInputSchema: z.ZodType<LiveEventActionInput> = z
  .object({
    removeOutputsOnStop: z.boolean().optional().describe("The flag indicates if remove LiveOutputs on Stop."),
  })
  .strict();

const streamingEntityScaleUnitSchema: z.ZodType<StreamingEntityScaleUnit> = z
  .object({
    scaleUnit: z.number().int().optional().describe("The scale unit number of the StreamingEndpoint."),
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

function scopeOf(parsed: z.infer<z.ZodObject<typeof scopeShape>>): AccountScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MediaStreamingClient): readonly McpTool[] {
  const scopeSchema = z.object(scopeShape).strict();
  const liveEventKeySchema = z.object({ ...scopeShape, liveEventName: liveEventNameSchema }).strict();
  const liveOutputKeySchema = z
    .object({ ...scopeShape, liveEventName: liveEventNameSchema, liveOutputName: liveOutputNameSchema })
    .strict();
  const streamingEndpointKeySchema = z
    .object({ ...scopeShape, streamingEndpointName: streamingEndpointNameSchema })
    .strict();
  const liveEventBodySchema = z.object({ ...scopeShape, liveEventName: liveEventNameSchema, body: liveEventSchema }).strict();
  const liveEventCreateSchema = z
    .object({
      ...scopeShape,
      liveEventName: liveEventNameSchema,
      body: liveEventSchema,
      autoStart: autoStartSchema,
    })
    .strict();
  const liveOutputCreateSchema = z
    .object({
      ...scopeShape,
      liveEventName: liveEventNameSchema,
      liveOutputName: liveOutputNameSchema,
      body: liveOutputSchema,
    })
    .strict();
  const liveEventStopSchema = z
    .object({ ...scopeShape, liveEventName: liveEventNameSchema, body: liveEventActionInputSchema })
    .strict();
  const streamingEndpointBodySchema = z
    .object({ ...scopeShape, streamingEndpointName: streamingEndpointNameSchema, body: streamingEndpointSchema })
    .strict();
  const streamingEndpointCreateSchema = z
    .object({
      ...scopeShape,
      streamingEndpointName: streamingEndpointNameSchema,
      body: streamingEndpointSchema,
      autoStart: autoStartSchema,
    })
    .strict();
  const streamingEndpointScaleSchema = z
    .object({
      ...scopeShape,
      streamingEndpointName: streamingEndpointNameSchema,
      body: streamingEntityScaleUnitSchema,
    })
    .strict();

  return [
    {
      name: "liveevents_list",
      description: "Lists the Live Events in the Media Services account.",
      method: "GET",
      path: LIVE_EVENTS,
      operationId: "LiveEvents_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<LiveEventListResult> => client.listLiveEvents(scopeOf(parsed))),
    },
    {
      name: "liveevents_delete",
      description: "Deletes a Live Event.",
      method: "DELETE",
      path: LIVE_EVENT,
      operationId: "LiveEvents_Delete",
      inputSchema: liveEventKeySchema,
      handler: (input) =>
        run(liveEventKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteLiveEvent(scopeOf(parsed), parsed.liveEventName);
          return null;
        }),
    },
    {
      name: "liveevents_get",
      description: "Gets a Live Event.",
      method: "GET",
      path: LIVE_EVENT,
      operationId: "LiveEvents_Get",
      inputSchema: liveEventKeySchema,
      handler: (input) =>
        run(
          liveEventKeySchema,
          input,
          async (parsed): Promise<LiveEvent> => client.getLiveEvent(scopeOf(parsed), parsed.liveEventName)
        ),
    },
    {
      name: "liveevents_update",
      description: "Updates an existing Live Event.",
      method: "PATCH",
      path: LIVE_EVENT,
      operationId: "LiveEvents_Update",
      inputSchema: liveEventBodySchema,
      handler: (input) =>
        run(
          liveEventBodySchema,
          input,
          async (parsed): Promise<LiveEvent> =>
            client.updateLiveEvent(scopeOf(parsed), parsed.liveEventName, parsed.body)
        ),
    },
    {
      name: "liveevents_create",
      description: "Creates a Live Event.",
      method: "PUT",
      path: LIVE_EVENT,
      operationId: "LiveEvents_Create",
      inputSchema: liveEventCreateSchema,
      handler: (input) =>
        run(
          liveEventCreateSchema,
          input,
          async (parsed): Promise<LiveEvent> =>
            client.createLiveEvent(scopeOf(parsed), parsed.liveEventName, parsed.body, parsed.autoStart)
        ),
    },
    {
      name: "liveoutputs_list",
      description: "Lists the Live Outputs in the Live Event.",
      method: "GET",
      path: LIVE_OUTPUTS,
      operationId: "LiveOutputs_List",
      inputSchema: liveEventKeySchema,
      handler: (input) =>
        run(
          liveEventKeySchema,
          input,
          async (parsed): Promise<LiveOutputListResult> =>
            client.listLiveOutputs(scopeOf(parsed), parsed.liveEventName)
        ),
    },
    {
      name: "liveoutputs_delete",
      description: "Deletes a Live Output.",
      method: "DELETE",
      path: LIVE_OUTPUT,
      operationId: "LiveOutputs_Delete",
      inputSchema: liveOutputKeySchema,
      handler: (input) =>
        run(liveOutputKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteLiveOutput(scopeOf(parsed), parsed.liveEventName, parsed.liveOutputName);
          return null;
        }),
    },
    {
      name: "liveoutputs_get",
      description: "Gets a Live Output.",
      method: "GET",
      path: LIVE_OUTPUT,
      operationId: "LiveOutputs_Get",
      inputSchema: liveOutputKeySchema,
      handler: (input) =>
        run(
          liveOutputKeySchema,
          input,
          async (parsed): Promise<LiveOutput> =>
            client.getLiveOutput(scopeOf(parsed), parsed.liveEventName, parsed.liveOutputName)
        ),
    },
    {
      name: "liveoutputs_create",
      description: "Creates a Live Output.",
      method: "PUT",
      path: LIVE_OUTPUT,
      operationId: "LiveOutputs_Create",
      inputSchema: liveOutputCreateSchema,
      handler: (input) =>
        run(
          liveOutputCreateSchema,
          input,
          async (parsed): Promise<LiveOutput> =>
            client.createLiveOutput(scopeOf(parsed), parsed.liveEventName, parsed.liveOutputName, parsed.body)
        ),
    },
    {
      name: "liveevents_reset",
      description: "Resets an existing Live Event.",
      method: "POST",
      path: `${LIVE_EVENT}/reset`,
      operationId: "LiveEvents_Reset",
      inputSchema: liveEventKeySchema,
      handler: (input) =>
        run(liveEventKeySchema, input, async (parsed): Promise<null> => {
          await client.resetLiveEvent(scopeOf(parsed), parsed.liveEventName);
          return null;
        }),
    },
    {
      name: "liveevents_start",
      description: "Starts an existing Live Event.",
      method: "POST",
      path: `${LIVE_EVENT}/start`,
      operationId: "LiveEvents_Start",
      inputSchema: liveEventKeySchema,
      handler: (input) =>
        run(liveEventKeySchema, input, async (parsed): Promise<null> => {
          await client.startLiveEvent(scopeOf(parsed), parsed.liveEventName);
          return null;
        }),
    },
    {
      name: "liveevents_stop",
      description: "Stops an existing Live Event.",
      method: "POST",
      path: `${LIVE_EVENT}/stop`,
      operationId: "LiveEvents_Stop",
      inputSchema: liveEventStopSchema,
      handler: (input) =>
        run(liveEventStopSchema, input, async (parsed): Promise<null> => {
          await client.stopLiveEvent(scopeOf(parsed), parsed.liveEventName, parsed.body);
          return null;
        }),
    },
    {
      name: "streamingendpoints_list",
      description: "Lists the StreamingEndpoints in the Media Services account.",
      method: "GET",
      path: STREAMING_ENDPOINTS,
      operationId: "StreamingEndpoints_List",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(
          scopeSchema,
          input,
          async (parsed): Promise<StreamingEndpointListResult> => client.listStreamingEndpoints(scopeOf(parsed))
        ),
    },
    {
      name: "streamingendpoints_delete",
      description: "Deletes a StreamingEndpoint.",
      method: "DELETE",
      path: STREAMING_ENDPOINT,
      operationId: "StreamingEndpoints_Delete",
      inputSchema: streamingEndpointKeySchema,
      handler: (input) =>
        run(streamingEndpointKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteStreamingEndpoint(scopeOf(parsed), parsed.streamingEndpointName);
          return null;
        }),
    },
    {
      name: "streamingendpoints_get",
      description: "Gets a StreamingEndpoint.",
      method: "GET",
      path: STREAMING_ENDPOINT,
      operationId: "StreamingEndpoints_Get",
      inputSchema: streamingEndpointKeySchema,
      handler: (input) =>
        run(
          streamingEndpointKeySchema,
          input,
          async (parsed): Promise<StreamingEndpoint> =>
            client.getStreamingEndpoint(scopeOf(parsed), parsed.streamingEndpointName)
        ),
    },
    {
      name: "streamingendpoints_update",
      description: "Updates an existing StreamingEndpoint.",
      method: "PATCH",
      path: STREAMING_ENDPOINT,
      operationId: "StreamingEndpoints_Update",
      inputSchema: streamingEndpointBodySchema,
      handler: (input) =>
        run(
          streamingEndpointBodySchema,
          input,
          async (parsed): Promise<StreamingEndpoint> =>
            client.updateStreamingEndpoint(scopeOf(parsed), parsed.streamingEndpointName, parsed.body)
        ),
    },
    {
      name: "streamingendpoints_create",
      description: "Creates a StreamingEndpoint.",
      method: "PUT",
      path: STREAMING_ENDPOINT,
      operationId: "StreamingEndpoints_Create",
      inputSchema: streamingEndpointCreateSchema,
      handler: (input) =>
        run(
          streamingEndpointCreateSchema,
          input,
          async (parsed): Promise<StreamingEndpoint> =>
            client.createStreamingEndpoint(
              scopeOf(parsed),
              parsed.streamingEndpointName,
              parsed.body,
              parsed.autoStart
            )
        ),
    },
    {
      name: "streamingendpoints_scale",
      description: "Scales an existing StreamingEndpoint.",
      method: "POST",
      path: `${STREAMING_ENDPOINT}/scale`,
      operationId: "StreamingEndpoints_Scale",
      inputSchema: streamingEndpointScaleSchema,
      handler: (input) =>
        run(streamingEndpointScaleSchema, input, async (parsed): Promise<null> => {
          await client.scaleStreamingEndpoint(scopeOf(parsed), parsed.streamingEndpointName, parsed.body);
          return null;
        }),
    },
    {
      name: "streamingendpoints_start",
      description: "Starts an existing StreamingEndpoint.",
      method: "POST",
      path: `${STREAMING_ENDPOINT}/start`,
      operationId: "StreamingEndpoints_Start",
      inputSchema: streamingEndpointKeySchema,
      handler: (input) =>
        run(streamingEndpointKeySchema, input, async (parsed): Promise<null> => {
          await client.startStreamingEndpoint(scopeOf(parsed), parsed.streamingEndpointName);
          return null;
        }),
    },
    {
      name: "streamingendpoints_stop",
      description: "Stops an existing StreamingEndpoint.",
      method: "POST",
      path: `${STREAMING_ENDPOINT}/stop`,
      operationId: "StreamingEndpoints_Stop",
      inputSchema: streamingEndpointKeySchema,
      handler: (input) =>
        run(streamingEndpointKeySchema, input, async (parsed): Promise<null> => {
          await client.stopStreamingEndpoint(scopeOf(parsed), parsed.streamingEndpointName);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MediaStreamingClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MediaStreamingClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MediaStreamingClient());
