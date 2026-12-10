import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ListContentKeysResponse,
  type ListPathsResponse,
  type StreamingLocator,
  type StreamingLocatorCollection,
  type StreamingPolicy,
  type StreamingPolicyCollection,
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

/** Semantic MCP server exposing every operation of the Azure Media Services document. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-07-01-swa";
const SERVER_VERSION = "0.0.1";

const LOCATORS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators";
const LOCATOR = `${LOCATORS}/{streamingLocatorName}`;
const POLICIES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies";
const POLICY = `${POLICIES}/{streamingPolicyName}`;

const listSchema = z
  .object({
    filter: z.string().min(1).optional().describe("Restricts the set of items returned ($filter)"),
    top: z.number().int().nonnegative().optional().describe("Limits the number of items returned ($top)"),
    orderby: z.string().min(1).optional().describe("Key by which the result collection is ordered ($orderby)"),
  })
  .strict();

const locatorNameSchema = z
  .object({
    streamingLocatorName: z.string().min(1).describe("The Streaming Locator name"),
  })
  .strict();

const policyNameSchema = z
  .object({
    streamingPolicyName: z.string().min(1).describe("The Streaming Policy name"),
  })
  .strict();

const trackPropertyConditionSchema = z
  .object({
    operation: z.enum(["Unknown", "Equal"]).optional(),
    property: z.enum(["Unknown", "FourCC"]).optional(),
    value: z.string().optional(),
  })
  .strict();

const trackSelectionSchema = z
  .object({ trackSelections: z.array(trackPropertyConditionSchema).optional() })
  .strict();

const enabledProtocolsSchema = z
  .object({
    dash: z.boolean().optional(),
    download: z.boolean().optional(),
    hls: z.boolean().optional(),
    smoothStreaming: z.boolean().optional(),
  })
  .strict();

const defaultKeySchema = z
  .object({ label: z.string().optional(), policyName: z.string().optional() })
  .strict();

const contentKeysSchema = z
  .object({
    defaultKey: defaultKeySchema.optional(),
    keyToTrackMappings: z
      .array(
        z
          .object({
            label: z.string().optional(),
            policyName: z.string().optional(),
            tracks: z.array(trackSelectionSchema).optional(),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const playReadySchema = z
  .object({
    customLicenseAcquisitionUrlTemplate: z.string().optional(),
    playReadyCustomAttributes: z.string().optional(),
  })
  .strict();

const widevineSchema = z
  .object({ customLicenseAcquisitionUrlTemplate: z.string().optional() })
  .strict();

const fairPlaySchema = z
  .object({
    allowPersistentLicense: z.boolean(),
    customLicenseAcquisitionUrlTemplate: z.string().optional(),
  })
  .strict();

const streamingPolicyPropertiesSchema = z
  .object({
    commonEncryptionCbcs: z
      .object({
        clearTracks: z.array(trackSelectionSchema).optional(),
        contentKeys: contentKeysSchema.optional(),
        drm: z
          .object({
            fairPlay: fairPlaySchema.optional(),
            playReady: playReadySchema.optional(),
            widevine: widevineSchema.optional(),
          })
          .strict()
          .optional(),
        enabledProtocols: enabledProtocolsSchema.optional(),
      })
      .strict()
      .optional(),
    commonEncryptionCenc: z
      .object({
        clearTracks: z.array(trackSelectionSchema).optional(),
        contentKeys: contentKeysSchema.optional(),
        drm: z
          .object({ playReady: playReadySchema.optional(), widevine: widevineSchema.optional() })
          .strict()
          .optional(),
        enabledProtocols: enabledProtocolsSchema.optional(),
      })
      .strict()
      .optional(),
    defaultContentKeyPolicyName: z.string().optional(),
    envelopeEncryption: z
      .object({
        clearTracks: z.array(trackSelectionSchema).optional(),
        contentKeys: contentKeysSchema.optional(),
        customKeyAcquisitionUrlTemplate: z.string().optional(),
        enabledProtocols: enabledProtocolsSchema.optional(),
      })
      .strict()
      .optional(),
    noEncryption: z.object({ enabledProtocols: enabledProtocolsSchema.optional() }).strict().optional(),
  })
  .strict();

const streamingPolicySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: streamingPolicyPropertiesSchema.optional(),
  })
  .strict();

const streamingLocatorPropertiesSchema = z
  .object({
    alternativeMediaId: z.string().optional(),
    assetName: z.string().min(1).describe("Asset Name"),
    contentKeys: z
      .array(
        z
          .object({
            id: z.string().min(1),
            labelReferenceInStreamingPolicy: z.string().optional(),
            policyName: z.string().optional(),
            tracks: z.array(trackSelectionSchema).optional(),
            type: z.enum(["CommonEncryptionCenc", "CommonEncryptionCbcs", "EnvelopeEncryption"]).optional(),
            value: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    defaultContentKeyPolicyName: z.string().optional(),
    endTime: z.string().optional(),
    filters: z.array(z.string()).optional(),
    startTime: z.string().optional(),
    streamingLocatorId: z.string().optional(),
    streamingPolicyName: z.string().min(1).describe("Name of the Streaming Policy used by this Streaming Locator"),
  })
  .strict();

const streamingLocatorSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: streamingLocatorPropertiesSchema.optional(),
  })
  .strict();

const createLocatorSchema = z
  .object({ streamingLocatorName: z.string().min(1), body: streamingLocatorSchema })
  .strict();

const createPolicySchema = z
  .object({ streamingPolicyName: z.string().min(1), body: streamingPolicySchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "streaming_locators_list",
      description: "Lists the Streaming Locators in the Media Services account (GET streamingLocators).",
      method: "GET",
      path: LOCATORS,
      operationId: "StreamingLocators_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<StreamingLocatorCollection> =>
          client.listStreamingLocators(parsed)
        ),
    },
    {
      name: "streaming_locators_delete",
      description: "Deletes a Streaming Locator in the Media Services account (DELETE streamingLocators/{name}).",
      method: "DELETE",
      path: LOCATOR,
      operationId: "StreamingLocators_Delete",
      inputSchema: locatorNameSchema,
      handler: (input) =>
        run(locatorNameSchema, input, async (parsed): Promise<void> =>
          client.deleteStreamingLocator(parsed.streamingLocatorName)
        ),
    },
    {
      name: "streaming_locators_get",
      description: "Gets the details of a Streaming Locator in the Media Services account (GET streamingLocators/{name}).",
      method: "GET",
      path: LOCATOR,
      operationId: "StreamingLocators_Get",
      inputSchema: locatorNameSchema,
      handler: (input) =>
        run(locatorNameSchema, input, async (parsed): Promise<StreamingLocator> =>
          client.getStreamingLocator(parsed.streamingLocatorName)
        ),
    },
    {
      name: "streaming_locators_create",
      description: "Creates a Streaming Locator in the Media Services account (PUT streamingLocators/{name}).",
      method: "PUT",
      path: LOCATOR,
      operationId: "StreamingLocators_Create",
      inputSchema: createLocatorSchema,
      handler: (input) =>
        run(createLocatorSchema, input, async (parsed): Promise<StreamingLocator> =>
          client.createStreamingLocator(parsed.streamingLocatorName, parsed.body)
        ),
    },
    {
      name: "streaming_locators_list_content_keys",
      description: "Lists the Content Keys used by a Streaming Locator (POST streamingLocators/{name}/listContentKeys).",
      method: "POST",
      path: `${LOCATOR}/listContentKeys`,
      operationId: "StreamingLocators_ListContentKeys",
      inputSchema: locatorNameSchema,
      handler: (input) =>
        run(locatorNameSchema, input, async (parsed): Promise<ListContentKeysResponse> =>
          client.listContentKeys(parsed.streamingLocatorName)
        ),
    },
    {
      name: "streaming_locators_list_paths",
      description: "Lists the Paths supported by a Streaming Locator (POST streamingLocators/{name}/listPaths).",
      method: "POST",
      path: `${LOCATOR}/listPaths`,
      operationId: "StreamingLocators_ListPaths",
      inputSchema: locatorNameSchema,
      handler: (input) =>
        run(locatorNameSchema, input, async (parsed): Promise<ListPathsResponse> =>
          client.listPaths(parsed.streamingLocatorName)
        ),
    },
    {
      name: "streaming_policies_list",
      description: "Lists the Streaming Policies in the Media Services account (GET streamingPolicies).",
      method: "GET",
      path: POLICIES,
      operationId: "StreamingPolicies_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<StreamingPolicyCollection> =>
          client.listStreamingPolicies(parsed)
        ),
    },
    {
      name: "streaming_policies_delete",
      description: "Deletes a Streaming Policy in the Media Services account (DELETE streamingPolicies/{name}).",
      method: "DELETE",
      path: POLICY,
      operationId: "StreamingPolicies_Delete",
      inputSchema: policyNameSchema,
      handler: (input) =>
        run(policyNameSchema, input, async (parsed): Promise<void> =>
          client.deleteStreamingPolicy(parsed.streamingPolicyName)
        ),
    },
    {
      name: "streaming_policies_get",
      description: "Gets the details of a Streaming Policy in the Media Services account (GET streamingPolicies/{name}).",
      method: "GET",
      path: POLICY,
      operationId: "StreamingPolicies_Get",
      inputSchema: policyNameSchema,
      handler: (input) =>
        run(policyNameSchema, input, async (parsed): Promise<StreamingPolicy> =>
          client.getStreamingPolicy(parsed.streamingPolicyName)
        ),
    },
    {
      name: "streaming_policies_create",
      description: "Creates a Streaming Policy in the Media Services account (PUT streamingPolicies/{name}).",
      method: "PUT",
      path: POLICY,
      operationId: "StreamingPolicies_Create",
      inputSchema: createPolicySchema,
      handler: (input) =>
        run(createPolicySchema, input, async (parsed): Promise<StreamingPolicy> =>
          client.createStreamingPolicy(parsed.streamingPolicyName, parsed.body)
        ),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
