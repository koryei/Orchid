import { z } from "zod";
import {
  ApiError,
  FirewallRulesClient,
  type FirewallRule,
  type FirewallRuleListResult,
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

/** Semantic MCP server exposing every operation of the firewall rules API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-firewallrules-2014-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const RULES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/firewallRules";
const RULE_PATH = `${RULES_PATH}/{firewallRuleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const firewallRuleNameSchema = z.string().min(1).describe("The name of the firewall rule.");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
};

const firewallRulePropertiesSchema = z
  .object({
    startIpAddress: z
      .string()
      .optional()
      .describe("The start IP address of the firewall rule. Must be IPv4 format."),
    endIpAddress: z
      .string()
      .optional()
      .describe("The end IP address of the firewall rule. Must be IPv4 format."),
  })
  .strict();

const firewallRuleSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    kind: z.string().optional().describe("Kind of server that contains this firewall rule."),
    location: z.string().optional().describe("Location of the server that contains this firewall rule."),
    name: z.string().optional().describe("Resource name."),
    properties: firewallRulePropertiesSchema
      .optional()
      .describe("The properties of the firewall rule."),
    type: z.string().optional().describe("Type of resource this is."),
  })
  .strict();

const listByServerSchema = z.object({ ...scopeShape }).strict();

const getSchema = z
  .object({
    ...scopeShape,
    firewallRuleName: firewallRuleNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...scopeShape,
    firewallRuleName: firewallRuleNameSchema,
    body: firewallRuleSchema.describe("The required parameters for creating or updating a firewall rule."),
  })
  .strict();

const deleteSchema = getSchema;

function textResult(data: unknown): McpToolResult {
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FirewallRulesClient): readonly McpTool[] {
  return [
    {
      name: "firewall_rules_list_by_server",
      description: "Returns a list of firewall rules for a SQL server.",
      method: "GET",
      path: RULES_PATH,
      operationId: "FirewallRules_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(
          listByServerSchema,
          input,
          async (parsed): Promise<FirewallRuleListResult> => client.listByServer(parsed)
        ),
    },
    {
      name: "firewall_rules_delete",
      description: "Deletes a firewall rule.",
      method: "DELETE",
      path: RULE_PATH,
      operationId: "FirewallRules_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<null> => {
          await client.delete(parsed, parsed.firewallRuleName);
          return null;
        }),
    },
    {
      name: "firewall_rules_get",
      description: "Gets a firewall rule.",
      method: "GET",
      path: RULE_PATH,
      operationId: "FirewallRules_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<FirewallRule> => client.get(parsed, parsed.firewallRuleName)
        ),
    },
    {
      name: "firewall_rules_create_or_update",
      description: "Creates or updates a firewall rule.",
      method: "PUT",
      path: RULE_PATH,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<FirewallRule> =>
            client.createOrUpdate(parsed, parsed.firewallRuleName, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FirewallRulesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FirewallRulesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FirewallRulesClient());
