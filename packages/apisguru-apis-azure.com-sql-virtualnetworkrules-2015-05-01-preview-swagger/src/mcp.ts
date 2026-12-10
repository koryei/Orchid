import { z } from "zod";
import {
  ApiError,
  VirtualNetworkRulesClient,
  type VirtualNetworkRule,
  type VirtualNetworkRuleListResult,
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

/** Semantic MCP server exposing every operation of the virtual network rules API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-virtualnetworkrules-2015-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const SERVER_RULES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/virtualNetworkRules";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const virtualNetworkRuleNameSchema = z.string().min(1).describe("The name of the virtual network rule.");

const virtualNetworkRulePropertiesSchema = z
  .object({
    ignoreMissingVnetServiceEndpoint: z
      .boolean()
      .optional()
      .describe("Create firewall rule before the virtual network has vnet service endpoint enabled."),
    state: z
      .enum(["Initializing", "InProgress", "Ready", "Deleting", "Unknown"])
      .optional()
      .describe("Virtual Network Rule State."),
    virtualNetworkSubnetId: z.string().min(1).describe("The ARM resource id of the virtual network subnet."),
  })
  .strict();

const virtualNetworkRuleSchema: z.ZodType<VirtualNetworkRule> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    properties: virtualNetworkRulePropertiesSchema.optional().describe("The virtual network rule properties."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const serverRulesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
  })
  .strict();

const serverRuleKeySchema = serverRulesSchema
  .extend({ virtualNetworkRuleName: virtualNetworkRuleNameSchema })
  .strict();

const serverRuleCreateSchema = serverRuleKeySchema
  .extend({
    body: virtualNetworkRuleSchema.describe("The requested virtual Network Rule Resource state."),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualNetworkRulesClient): readonly McpTool[] {
  return [
    {
      name: "virtual_network_rules_list_by_server",
      description: "Gets a list of virtual network rules in a server.",
      method: "GET",
      path: SERVER_RULES_PATH,
      operationId: "VirtualNetworkRules_ListByServer",
      inputSchema: serverRulesSchema,
      handler: (input) =>
        run(
          serverRulesSchema,
          input,
          async (parsed): Promise<VirtualNetworkRuleListResult> =>
            client.listByServer(parsed.subscriptionId, parsed.resourceGroupName, parsed.serverName)
        ),
    },
    {
      name: "virtual_network_rules_delete",
      description: "Deletes the virtual network rule with the given name.",
      method: "DELETE",
      path: `${SERVER_RULES_PATH}/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Delete",
      inputSchema: serverRuleKeySchema,
      handler: (input) =>
        run(serverRuleKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.virtualNetworkRuleName
          );
          return null;
        }),
    },
    {
      name: "virtual_network_rules_get",
      description: "Gets a virtual network rule.",
      method: "GET",
      path: `${SERVER_RULES_PATH}/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_Get",
      inputSchema: serverRuleKeySchema,
      handler: (input) =>
        run(
          serverRuleKeySchema,
          input,
          async (parsed): Promise<VirtualNetworkRule> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.virtualNetworkRuleName
            )
        ),
    },
    {
      name: "virtual_network_rules_create_or_update",
      description: "Creates or updates an existing virtual network rule.",
      method: "PUT",
      path: `${SERVER_RULES_PATH}/{virtualNetworkRuleName}`,
      operationId: "VirtualNetworkRules_CreateOrUpdate",
      inputSchema: serverRuleCreateSchema,
      handler: (input) =>
        run(
          serverRuleCreateSchema,
          input,
          async (parsed): Promise<VirtualNetworkRule> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.virtualNetworkRuleName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualNetworkRulesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new VirtualNetworkRulesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new VirtualNetworkRulesClient());
