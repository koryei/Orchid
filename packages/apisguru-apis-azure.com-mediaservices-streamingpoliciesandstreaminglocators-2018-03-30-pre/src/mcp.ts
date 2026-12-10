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

/** Semantic MCP server exposing every operation of the Media Services RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-03-30-pre";
const SERVER_VERSION = "0.0.1";

const LOCATORS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingLocators";
const LOCATOR_PATH = `${LOCATORS_PATH}/{streamingLocatorName}`;
const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}/streamingPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{streamingPolicyName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The Version of the API to be used with the client request, e.g. 2018-03-30-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The unique identifier for a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the Azure subscription");

const accountNameSchema = z.string().min(1).describe("The Media Services account name");

const streamingLocatorNameSchema = z.string().min(1).describe("The Streaming Locator name");

const streamingPolicyNameSchema = z.string().min(1).describe("The Streaming Policy name");

const filterSchema = z.string().optional().describe("Restricts the set of items returned");

const topSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Non-negative integer n limiting the number of items returned from a collection");

const orderbySchema = z
  .string()
  .optional()
  .describe("Specifies the key by which the result collection should be ordered");

const enabledProtocolsSchema = z
  .object({
    dash: z.boolean().describe("Enable Dash protocol or not"),
    download: z.boolean().describe("Enable Download protocol or not"),
    hls: z.boolean().describe("Enable Hls protocol or not"),
    smoothStreaming: z.boolean().describe("Enable SmoothStreaming protocol or not"),
  })
  .strict();

const trackPropertyConditionSchema = z
  .object({
    operation: z.enum(["Unknown", "Equal"]).optional().describe("Track property condition operation"),
    property: z.enum(["Unknown", "FourCC"]).optional().describe("Track property type"),
    value: z.string().optional().describe("Track property value"),
  })
  .strict();

const trackSelectionSchema = z
  .object({
    trackSelections: z
      .array(trackPropertyConditionSchema)
      .optional()
      .describe("Track property condition list which can specify track(s)"),
  })
  .strict();

const defaultKeySchema = z
  .object({
    label: z.string().optional().describe("Label used to specify the Content Key"),
    policyName: z.string().optional().describe("Policy used by Default Key"),
  })
  .strict();

const streamingPolicyContentKeySchema = z
  .object({
    label: z.string().optional().describe("Label used to specify the Content Key"),
    policyName: z.string().optional().describe("Policy used by Content Key"),
    tracks: z.array(trackSelectionSchema).optional().describe("Tracks which use this content key"),
  })
  .strict();

const streamingPolicyContentKeysSchema = z
  .object({
    defaultKey: defaultKeySchema.optional(),
    keyToTrackMappings: z
      .array(streamingPolicyContentKeySchema)
      .optional()
      .describe("Representing tracks that need a separate content key"),
  })
  .strict();

const fairPlaySchema = z
  .object({
    allowPersistentLicense: z.boolean().describe("All license to be persistent or not"),
    customLicenseAcquisitionUrlTemplate: z
      .string()
      .optional()
      .describe("Template for a customer service to deliver keys to end users"),
  })
  .strict();

const playReadySchema = z
  .object({
    customLicenseAcquisitionUrlTemplate: z
      .string()
      .optional()
      .describe("Template for a customer service to deliver keys to end users"),
    playReadyCustomAttributes: z.string().optional().describe("Custom attributes for PlayReady"),
  })
  .strict();

const widevineSchema = z
  .object({
    customLicenseAcquisitionUrlTemplate: z
      .string()
      .optional()
      .describe("Template for a customer service to deliver keys to end users"),
  })
  .strict();

const commonEncryptionCbcsSchema = z
  .object({
    clearTracks: z.array(trackSelectionSchema).optional().describe("Tracks that should not be encrypted"),
    contentKeys: streamingPolicyContentKeysSchema.optional(),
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
  .strict();

const commonEncryptionCencSchema = z
  .object({
    clearTracks: z.array(trackSelectionSchema).optional().describe("Tracks that should not be encrypted"),
    contentKeys: streamingPolicyContentKeysSchema.optional(),
    drm: z
      .object({
        playReady: playReadySchema.optional(),
        widevine: widevineSchema.optional(),
      })
      .strict()
      .optional(),
    enabledProtocols: enabledProtocolsSchema.optional(),
  })
  .strict();

const envelopeEncryptionSchema = z
  .object({
    clearTracks: z.array(trackSelectionSchema).optional().describe("Tracks that should not be encrypted"),
    contentKeys: streamingPolicyContentKeysSchema.optional(),
    customLicenseAcquisitionUrlTemplate: z
      .string()
      .optional()
      .describe("Template for a customer service to deliver keys to end users"),
    enabledProtocols: enabledProtocolsSchema.optional(),
  })
  .strict();

const noEncryptionSchema = z
  .object({
    enabledProtocols: enabledProtocolsSchema.optional(),
  })
  .strict();

const armResourceFields = {
  id: z.string().optional().describe("Fully qualified resource ID for the resource"),
  name: z.string().optional().describe("The name of the resource"),
  type: z.string().optional().describe("The type of the resource"),
};

const streamingPolicySchema = z
  .object({
    ...armResourceFields,
    properties: z
      .object({
        commonEncryptionCbcs: commonEncryptionCbcsSchema.optional(),
        commonEncryptionCenc: commonEncryptionCencSchema.optional(),
        created: z.string().optional().describe("Creation time of Streaming Policy"),
        defaultContentKeyPolicyName: z.string().optional().describe("Default ContentKey used"),
        envelopeEncryption: envelopeEncryptionSchema.optional(),
        noEncryption: noEncryptionSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const streamingLocatorUserDefinedContentKeySchema = z
  .object({
    id: z.string().min(1).describe("ID of Content Key"),
    label: z.string().optional().describe("The Content Key description"),
    value: z.string().optional().describe("The Content Key secret"),
  })
  .strict();

const streamingLocatorSchema = z
  .object({
    ...armResourceFields,
    properties: z
      .object({
        assetName: z.string().min(1).describe("Asset Name"),
        contentKeys: z
          .array(streamingLocatorUserDefinedContentKeySchema)
          .optional()
          .describe("ContentKeys used by this Streaming Locator"),
        created: z.string().optional().describe("Creation time of Streaming Locator"),
        defaultContentKeyPolicyName: z.string().optional().describe("Default ContentKeyPolicy used"),
        endTime: z.string().optional().describe("EndTime of Streaming Locator"),
        startTime: z.string().optional().describe("StartTime of Streaming Locator"),
        streamingLocatorId: z.string().optional().describe("StreamingLocatorId of Streaming Locator"),
        streamingPolicyName: z.string().min(1).describe("Streaming policy name used by this locator"),
      })
      .strict()
      .optional(),
  })
  .strict();

const accountPathShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
  apiVersion: apiVersionSchema,
};

const listSchema = z
  .object({
    ...accountPathShape,
    $filter: filterSchema,
    $top: topSchema,
    $orderby: orderbySchema,
  })
  .strict();

const locatorSchema = z
  .object({
    ...accountPathShape,
    streamingLocatorName: streamingLocatorNameSchema,
  })
  .strict();

const policySchema = z
  .object({
    ...accountPathShape,
    streamingPolicyName: streamingPolicyNameSchema,
  })
  .strict();

const locatorCreateSchema = z
  .object({
    ...accountPathShape,
    streamingLocatorName: streamingLocatorNameSchema,
    body: streamingLocatorSchema.describe("The request parameters"),
  })
  .strict();

const policyCreateSchema = z
  .object({
    ...accountPathShape,
    streamingPolicyName: streamingPolicyNameSchema,
    body: streamingPolicySchema.describe("The request parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

type ListInput = z.infer<typeof listSchema>;
type LocatorInput = z.infer<typeof locatorSchema>;
type PolicyInput = z.infer<typeof policySchema>;

function accountParams(parsed: ListInput | LocatorInput | PolicyInput): {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  apiVersion?: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    accountName: parsed.accountName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "streaming_locators_list",
      description: `Lists the Streaming Locators in the account from GET ${LOCATORS_PATH}.`,
      method: "GET",
      path: LOCATORS_PATH,
      operationId: "StreamingLocators_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<StreamingLocatorCollection> =>
          client.streamingLocatorsList({
            ...accountParams(parsed),
            $filter: parsed.$filter,
            $top: parsed.$top,
            $orderby: parsed.$orderby,
          })
        ),
    },
    {
      name: "streaming_locators_get",
      description: `Gets the details of a Streaming Locator in the Media Services account from GET ${LOCATOR_PATH}.`,
      method: "GET",
      path: LOCATOR_PATH,
      operationId: "StreamingLocators_Get",
      inputSchema: locatorSchema,
      handler: (input) =>
        run(locatorSchema, input, async (parsed): Promise<StreamingLocator> =>
          client.streamingLocatorsGet({ ...accountParams(parsed), streamingLocatorName: parsed.streamingLocatorName })
        ),
    },
    {
      name: "streaming_locators_create",
      description: `Creates a Streaming Locator in the Media Services account from PUT ${LOCATOR_PATH}.`,
      method: "PUT",
      path: LOCATOR_PATH,
      operationId: "StreamingLocators_Create",
      inputSchema: locatorCreateSchema,
      handler: (input) =>
        run(
          locatorCreateSchema,
          input,
          async (parsed): Promise<StreamingLocator> =>
            client.streamingLocatorsCreate({
              ...accountParams(parsed),
              streamingLocatorName: parsed.streamingLocatorName,
              body: parsed.body as StreamingLocator,
            })
        ),
    },
    {
      name: "streaming_locators_delete",
      description: `Deletes a Streaming Locator in the Media Services account from DELETE ${LOCATOR_PATH}.`,
      method: "DELETE",
      path: LOCATOR_PATH,
      operationId: "StreamingLocators_Delete",
      inputSchema: locatorSchema,
      handler: (input) =>
        run(locatorSchema, input, async (parsed): Promise<undefined> =>
          client.streamingLocatorsDelete({ ...accountParams(parsed), streamingLocatorName: parsed.streamingLocatorName })
        ),
    },
    {
      name: "streaming_locators_list_content_keys",
      description: `Lists the Content Keys used by this Streaming Locator from POST ${LOCATOR_PATH}/listContentKeys.`,
      method: "POST",
      path: `${LOCATOR_PATH}/listContentKeys`,
      operationId: "StreamingLocators_ListContentKeys",
      inputSchema: locatorSchema,
      handler: (input) =>
        run(locatorSchema, input, async (parsed): Promise<ListContentKeysResponse> =>
          client.streamingLocatorsListContentKeys({
            ...accountParams(parsed),
            streamingLocatorName: parsed.streamingLocatorName,
          })
        ),
    },
    {
      name: "streaming_locators_list_paths",
      description: `Lists the Paths supported by this Streaming Locator from POST ${LOCATOR_PATH}/listPaths.`,
      method: "POST",
      path: `${LOCATOR_PATH}/listPaths`,
      operationId: "StreamingLocators_ListPaths",
      inputSchema: locatorSchema,
      handler: (input) =>
        run(locatorSchema, input, async (parsed): Promise<ListPathsResponse> =>
          client.streamingLocatorsListPaths({
            ...accountParams(parsed),
            streamingLocatorName: parsed.streamingLocatorName,
          })
        ),
    },
    {
      name: "streaming_policies_list",
      description: `Lists the Streaming Policies in the account from GET ${POLICIES_PATH}.`,
      method: "GET",
      path: POLICIES_PATH,
      operationId: "StreamingPolicies_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<StreamingPolicyCollection> =>
          client.streamingPoliciesList({
            ...accountParams(parsed),
            $filter: parsed.$filter,
            $top: parsed.$top,
            $orderby: parsed.$orderby,
          })
        ),
    },
    {
      name: "streaming_policies_get",
      description: `Gets the details of a Streaming Policy in the Media Services account from GET ${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "StreamingPolicies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<StreamingPolicy> =>
          client.streamingPoliciesGet({ ...accountParams(parsed), streamingPolicyName: parsed.streamingPolicyName })
        ),
    },
    {
      name: "streaming_policies_create",
      description: `Creates a Streaming Policy in the Media Services account from PUT ${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "StreamingPolicies_Create",
      inputSchema: policyCreateSchema,
      handler: (input) =>
        run(
          policyCreateSchema,
          input,
          async (parsed): Promise<StreamingPolicy> =>
            client.streamingPoliciesCreate({
              ...accountParams(parsed),
              streamingPolicyName: parsed.streamingPolicyName,
              body: parsed.body as StreamingPolicy,
            })
        ),
    },
    {
      name: "streaming_policies_delete",
      description: `Deletes a Streaming Policy in the Media Services account from DELETE ${POLICY_PATH}.`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "StreamingPolicies_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<undefined> =>
          client.streamingPoliciesDelete({ ...accountParams(parsed), streamingPolicyName: parsed.streamingPolicyName })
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
