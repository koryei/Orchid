import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type JsonObject,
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
  "apisguru-apis-azure.com-mediaservices-streamingpoliciesandstreaminglocators-2018-06-01-pre";
const SERVER_VERSION = "0.0.1";

const ACCOUNT_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Media/mediaServices/{accountName}";
const LOCATORS_PATH = `${ACCOUNT_PATH}/streamingLocators`;
const LOCATOR_PATH = `${LOCATORS_PATH}/{streamingLocatorName}`;
const POLICIES_PATH = `${ACCOUNT_PATH}/streamingPolicies`;
const POLICY_PATH = `${POLICIES_PATH}/{streamingPolicyName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01-preview");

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

const accountScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  accountName: accountNameSchema,
};

const listSchema = z
  .object({
    ...accountScopeShape,
    filter: z.string().min(1).optional().describe("Restricts the set of items returned"),
    top: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("Limits the number of items returned from a collection"),
    orderby: z.string().min(1).optional().describe("The key by which the result collection should be ordered"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const locatorScopeSchema = z
  .object({
    ...accountScopeShape,
    streamingLocatorName: streamingLocatorNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyScopeSchema = z
  .object({
    ...accountScopeShape,
    streamingPolicyName: streamingPolicyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jsonObjectSchema: z.ZodType<JsonObject> = z.record(z.unknown()).describe("JSON request payload");

const locatorCreateSchema = z
  .object({
    ...accountScopeShape,
    streamingLocatorName: streamingLocatorNameSchema,
    body: jsonObjectSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyCreateSchema = z
  .object({
    ...accountScopeShape,
    streamingPolicyName: streamingPolicyNameSchema,
    body: jsonObjectSchema,
    apiVersion: apiVersionSchema,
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
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            filter: parsed.filter,
            top: parsed.top,
            orderby: parsed.orderby,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_locators_get",
      description: `Get the details of a Streaming Locator in the Media Services account from GET ${LOCATOR_PATH}.`,
      method: "GET",
      path: LOCATOR_PATH,
      operationId: "StreamingLocators_Get",
      inputSchema: locatorScopeSchema,
      handler: (input) =>
        run(locatorScopeSchema, input, async (parsed): Promise<StreamingLocator> =>
          client.streamingLocatorsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingLocatorName: parsed.streamingLocatorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_locators_create",
      description: `Create a Streaming Locator in the Media Services account from PUT ${LOCATOR_PATH}.`,
      method: "PUT",
      path: LOCATOR_PATH,
      operationId: "StreamingLocators_Create",
      inputSchema: locatorCreateSchema,
      handler: (input) =>
        run(locatorCreateSchema, input, async (parsed): Promise<StreamingLocator> =>
          client.streamingLocatorsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingLocatorName: parsed.streamingLocatorName,
            body: parsed.body as StreamingLocator,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_locators_delete",
      description: `Deletes a Streaming Locator in the Media Services account from DELETE ${LOCATOR_PATH}.`,
      method: "DELETE",
      path: LOCATOR_PATH,
      operationId: "StreamingLocators_Delete",
      inputSchema: locatorScopeSchema,
      handler: (input) =>
        run(locatorScopeSchema, input, async (parsed): Promise<undefined> =>
          client.streamingLocatorsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingLocatorName: parsed.streamingLocatorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_locators_list_content_keys",
      description: `List Content Keys used by this Streaming Locator from POST ${LOCATOR_PATH}/listContentKeys.`,
      method: "POST",
      path: `${LOCATOR_PATH}/listContentKeys`,
      operationId: "StreamingLocators_ListContentKeys",
      inputSchema: locatorScopeSchema,
      handler: (input) =>
        run(locatorScopeSchema, input, async (parsed): Promise<ListContentKeysResponse> =>
          client.streamingLocatorsListContentKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingLocatorName: parsed.streamingLocatorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_locators_list_paths",
      description: `List Paths supported by this Streaming Locator from POST ${LOCATOR_PATH}/listPaths.`,
      method: "POST",
      path: `${LOCATOR_PATH}/listPaths`,
      operationId: "StreamingLocators_ListPaths",
      inputSchema: locatorScopeSchema,
      handler: (input) =>
        run(locatorScopeSchema, input, async (parsed): Promise<ListPathsResponse> =>
          client.streamingLocatorsListPaths({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingLocatorName: parsed.streamingLocatorName,
            apiVersion: parsed.apiVersion,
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
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            filter: parsed.filter,
            top: parsed.top,
            orderby: parsed.orderby,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_policies_get",
      description: `Get the details of a Streaming Policy in the Media Services account from GET ${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "StreamingPolicies_Get",
      inputSchema: policyScopeSchema,
      handler: (input) =>
        run(policyScopeSchema, input, async (parsed): Promise<StreamingPolicy> =>
          client.streamingPoliciesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingPolicyName: parsed.streamingPolicyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_policies_create",
      description: `Create a Streaming Policy in the Media Services account from PUT ${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "StreamingPolicies_Create",
      inputSchema: policyCreateSchema,
      handler: (input) =>
        run(policyCreateSchema, input, async (parsed): Promise<StreamingPolicy> =>
          client.streamingPoliciesCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingPolicyName: parsed.streamingPolicyName,
            body: parsed.body as StreamingPolicy,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "streaming_policies_delete",
      description: `Deletes a Streaming Policy in the Media Services account from DELETE ${POLICY_PATH}.`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "StreamingPolicies_Delete",
      inputSchema: policyScopeSchema,
      handler: (input) =>
        run(policyScopeSchema, input, async (parsed): Promise<undefined> =>
          client.streamingPoliciesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            accountName: parsed.accountName,
            streamingPolicyName: parsed.streamingPolicyName,
            apiVersion: parsed.apiVersion,
          })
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
