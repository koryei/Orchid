import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FirewallRule,
  type FirewallRuleList,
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

/** Semantic MCP server exposing every operation of the Azure SQL firewall rules API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-firewallrules-2015-05-01-preview-swagger";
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

const rulePropertiesSchema = z
  .object({
    startIpAddress: z
      .string()
      .min(1)
      .describe("The start IP address of the firewall rule. Must be IPv4 format."),
    endIpAddress: z
      .string()
      .min(1)
      .describe("The end IP address of the firewall rule. Must be IPv4 format."),
  })
  .strict();

const firewallRuleSchema = z
  .object({
    id: z.string().min(1).optional().describe("Resource ID."),
    name: z.string().min(1).optional().describe("Resource name."),
    type: z.string().min(1).optional().describe("Resource type."),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const listByServerSchema = z.object({ ...scopeShape }).strict();

const replaceSchema = z
  .object({
    ...scopeShape,
    body: z
      .object({ values: z.array(firewallRuleSchema).describe("The firewall rules to apply.") })
      .strict()
      .describe("The firewall rules to replace on the server."),
  })
  .strict();

const ruleScopeShape = { ...scopeShape, firewallRuleName: firewallRuleNameSchema };

const deleteSchema = z.object({ ...ruleScopeShape }).strict();

const getSchema = z.object({ ...ruleScopeShape }).strict();

const createOrUpdateSchema = z
  .object({
    ...ruleScopeShape,
    body: firewallRuleSchema.describe("The required parameters for creating or updating a firewall rule."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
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
      name: "firewall_rules_list_by_server",
      description:
        "Gets a list of firewall rules for an Azure SQL server from GET .../servers/{serverName}/firewallRules.",
      method: "GET",
      path: RULES_PATH,
      operationId: "FirewallRules_ListByServer",
      inputSchema: listByServerSchema,
      handler: (input) =>
        run(listByServerSchema, input, async (parsed): Promise<FirewallRuleListResult> =>
          client.listByServer(parsed)
        ),
    },
    {
      name: "firewall_rules_replace",
      description:
        "Replaces all firewall rules on the server via PUT .../servers/{serverName}/firewallRules.",
      method: "PUT",
      path: RULES_PATH,
      operationId: "FirewallRules_Replace",
      inputSchema: replaceSchema,
      handler: (input) =>
        run(replaceSchema, input, async (parsed): Promise<FirewallRule> => {
          const body: FirewallRuleList = { values: parsed.body.values };
          return client.replace(parsed, body);
        }),
    },
    {
      name: "firewall_rules_delete",
      description:
        "Deletes a firewall rule from DELETE .../servers/{serverName}/firewallRules/{firewallRuleName}.",
      method: "DELETE",
      path: RULE_PATH,
      operationId: "FirewallRules_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteRule(parsed);
        }),
    },
    {
      name: "firewall_rules_get",
      description:
        "Gets a firewall rule from GET .../servers/{serverName}/firewallRules/{firewallRuleName}.",
      method: "GET",
      path: RULE_PATH,
      operationId: "FirewallRules_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<FirewallRule> => client.get(parsed)),
    },
    {
      name: "firewall_rules_create_or_update",
      description:
        "Creates or updates a firewall rule via PUT .../servers/{serverName}/firewallRules/{firewallRuleName}.",
      method: "PUT",
      path: RULE_PATH,
      operationId: "FirewallRules_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<FirewallRule> =>
          client.createOrUpdate(parsed, parsed.body)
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
