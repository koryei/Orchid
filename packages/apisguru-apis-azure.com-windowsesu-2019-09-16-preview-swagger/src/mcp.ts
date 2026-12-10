import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MultipleActivationKey,
  type MultipleActivationKeyList,
  type OperationList,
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

/** Semantic MCP server exposing every operation of the Windows.ESU RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-windowsesu-2019-09-16-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.WindowsESU/operations";
const KEYS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.WindowsESU/multipleActivationKeys";
const GROUP_KEYS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys";
const KEY_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.WindowsESU/multipleActivationKeys/{multipleActivationKeyName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for this operation, e.g. 2019-09-16-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The ID of the target subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("The name of the resource group. The name is case insensitive");

const keyNameSchema = z.string().min(1).describe("The name of the MAK key");

const osTypeSchema = z
  .enum(["Windows7", "WindowsServer2008", "WindowsServer2008R2"])
  .describe("Type of OS for which the key is requested");

const supportTypeSchema = z
  .enum(["SupplementalServicing", "PremiumAssurance"])
  .describe("Type of support");

const keyPropertiesSchema = z
  .object({
    agreementNumber: z
      .string()
      .describe("Agreement number under which the key is requested")
      .optional(),
    installedServerNumber: z
      .number()
      .int()
      .min(1)
      .max(5000)
      .describe("Number of activations/servers using the MAK key")
      .optional(),
    isEligible: z
      .boolean()
      .describe("True when the requested key will only be used inside the organization")
      .optional(),
    osType: osTypeSchema.optional(),
    supportType: supportTypeSchema.optional(),
  })
  .strict();

const tagsSchema = z.record(z.string()).describe("Resource tags");

const keyBodySchema = z
  .object({
    location: z.string().min(1).describe("The geo-location where the resource lives"),
    tags: tagsSchema.optional(),
    properties: keyPropertiesSchema.optional(),
  })
  .strict();

const updateBodySchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const keysListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupKeysListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const keyParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    multipleActivationKeyName: keyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const keyCreateSchema = keyParamsSchema.extend({ body: keyBodySchema }).strict();

const keyUpdateSchema = keyParamsSchema.extend({ body: updateBodySchema }).strict();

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
      name: "operations_list",
      description: `List all available Windows.ESU provider operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "multiple_activation_keys_list",
      description: `List all Multiple Activation Keys (MAK) created for a subscription from GET ${KEYS_PATH}.`,
      method: "GET",
      path: KEYS_PATH,
      operationId: "MultipleActivationKeys_List",
      inputSchema: keysListSchema,
      handler: (input) =>
        run(keysListSchema, input, async (parsed): Promise<MultipleActivationKeyList> =>
          client.multipleActivationKeysList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "multiple_activation_keys_list_by_resource_group",
      description: `List all Multiple Activation Keys (MAK) in a resource group from GET ${GROUP_KEYS_PATH}.`,
      method: "GET",
      path: GROUP_KEYS_PATH,
      operationId: "MultipleActivationKeys_ListByResourceGroup",
      inputSchema: groupKeysListSchema,
      handler: (input) =>
        run(groupKeysListSchema, input, async (parsed): Promise<MultipleActivationKeyList> =>
          client.multipleActivationKeysListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "multiple_activation_keys_get",
      description: `Get a MAK key from GET ${KEY_PATH}.`,
      method: "GET",
      path: KEY_PATH,
      operationId: "MultipleActivationKeys_Get",
      inputSchema: keyParamsSchema,
      handler: (input) =>
        run(keyParamsSchema, input, async (parsed): Promise<MultipleActivationKey> =>
          client.multipleActivationKeysGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            multipleActivationKeyName: parsed.multipleActivationKeyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "multiple_activation_keys_create",
      description: `Create a MAK key with PUT ${KEY_PATH}.`,
      method: "PUT",
      path: KEY_PATH,
      operationId: "MultipleActivationKeys_Create",
      inputSchema: keyCreateSchema,
      handler: (input) =>
        run(keyCreateSchema, input, async (parsed): Promise<MultipleActivationKey> =>
          client.multipleActivationKeysCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            multipleActivationKeyName: parsed.multipleActivationKeyName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "multiple_activation_keys_update",
      description: `Update a MAK key with PATCH ${KEY_PATH}.`,
      method: "PATCH",
      path: KEY_PATH,
      operationId: "MultipleActivationKeys_Update",
      inputSchema: keyUpdateSchema,
      handler: (input) =>
        run(keyUpdateSchema, input, async (parsed): Promise<MultipleActivationKey> =>
          client.multipleActivationKeysUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            multipleActivationKeyName: parsed.multipleActivationKeyName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "multiple_activation_keys_delete",
      description: `Delete a MAK key with DELETE ${KEY_PATH}.`,
      method: "DELETE",
      path: KEY_PATH,
      operationId: "MultipleActivationKeys_Delete",
      inputSchema: keyParamsSchema,
      handler: (input) =>
        run(keyParamsSchema, input, async (parsed): Promise<undefined> =>
          client.multipleActivationKeysDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            multipleActivationKeyName: parsed.multipleActivationKeyName,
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

export type { ClientOptions };
