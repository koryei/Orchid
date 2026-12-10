import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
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

/** Semantic MCP server exposing every operation of the Firewall Policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-firewallpolicy-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const firewallPolicyName = z.string().min(1).describe("The name of the Firewall Policy.");
const ruleGroupName = z.string().min(1).describe("The name of the FirewallPolicyRuleGroup.");

const tagsBody = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

const policyBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z
      .object({
        threatIntelMode: z.enum(["Alert", "Deny", "Off"]).optional(),
        basePolicy: z.object({ id: z.string().optional() }).optional(),
      })
      .strict()
      .optional()
      .describe("Firewall Policy definition."),
  })
  .strict()
  .describe("FirewallPolicy Resource.");

const ruleGroupBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Rule group name."),
    properties: z
      .object({
        priority: z.number().int().min(100).max(65000).optional(),
        rules: z.array(z.record(z.unknown())).optional(),
      })
      .strict()
      .optional()
      .describe("Properties of the rule group."),
  })
  .strict()
  .describe("Rule Group resource.");

const policySchema = z.object({ subscriptionId, resourceGroupName, firewallPolicyName }).strict();
const policyListSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const subscriptionSchema = z.object({ subscriptionId }).strict();
const policyGetSchema = policySchema
  .extend({ expand: z.string().min(1).optional().describe("Expands referenced resources.") })
  .strict();
const policyBodySchema = policySchema.extend({ body: policyBody }).strict();
const tagsSchema = policySchema.extend({ body: tagsBody }).strict();
const ruleGroupSchema = policySchema.extend({ ruleGroupName }).strict();
const ruleGroupBodySchema = ruleGroupSchema.extend({ body: ruleGroupBody }).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
      name: "firewall_policies_list_all",
      description:
        "Gets all the Firewall Policies in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies",
      operationId: "FirewallPolicies_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed) =>
          client.listAllFirewallPolicies(parsed.subscriptionId)
        ),
    },
    {
      name: "firewall_policies_list",
      description:
        "Lists all Firewall Policies in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies",
      operationId: "FirewallPolicies_List",
      inputSchema: policyListSchema,
      handler: (input) =>
        run(policyListSchema, input, (parsed) =>
          client.listFirewallPolicies(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "firewall_policies_delete",
      description:
        "Deletes the specified Firewall Policy (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, (parsed) =>
          client.deleteFirewallPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName
          )
        ),
    },
    {
      name: "firewall_policies_get",
      description:
        "Gets the specified Firewall Policy (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_Get",
      inputSchema: policyGetSchema,
      handler: (input) =>
        run(policyGetSchema, input, (parsed) =>
          client.getFirewallPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            { expand: parsed.expand }
          )
        ),
    },
    {
      name: "firewall_policies_update_tags",
      description:
        "Updates a Firewall Policy's tags (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_UpdateTags",
      inputSchema: tagsSchema,
      handler: (input) =>
        run(tagsSchema, input, (parsed) =>
          client.updateFirewallPolicyTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.body as JsonValue
          )
        ),
    },
    {
      name: "firewall_policies_create_or_update",
      description:
        "Creates or updates the specified Firewall Policy (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_CreateOrUpdate",
      inputSchema: policyBodySchema,
      handler: (input) =>
        run(policyBodySchema, input, (parsed) =>
          client.createOrUpdateFirewallPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.body as JsonValue
          )
        ),
    },
    {
      name: "firewall_policy_rule_groups_list",
      description:
        "Lists all FirewallPolicyRuleGroups in a FirewallPolicy resource (GET .../firewallPolicies/{firewallPolicyName}/ruleGroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups",
      operationId: "FirewallPolicyRuleGroups_List",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, (parsed) =>
          client.listRuleGroups(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName
          )
        ),
    },
    {
      name: "firewall_policy_rule_groups_delete",
      description:
        "Deletes the specified FirewallPolicyRuleGroup (DELETE .../firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
      operationId: "FirewallPolicyRuleGroups_Delete",
      inputSchema: ruleGroupSchema,
      handler: (input) =>
        run(ruleGroupSchema, input, (parsed) =>
          client.deleteRuleGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.ruleGroupName
          )
        ),
    },
    {
      name: "firewall_policy_rule_groups_get",
      description:
        "Gets the specified FirewallPolicyRuleGroup (GET .../firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
      operationId: "FirewallPolicyRuleGroups_Get",
      inputSchema: ruleGroupSchema,
      handler: (input) =>
        run(ruleGroupSchema, input, (parsed) =>
          client.getRuleGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.ruleGroupName
          )
        ),
    },
    {
      name: "firewall_policy_rule_groups_create_or_update",
      description:
        "Creates or updates the specified FirewallPolicyRuleGroup (PUT .../firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
      operationId: "FirewallPolicyRuleGroups_CreateOrUpdate",
      inputSchema: ruleGroupBodySchema,
      handler: (input) =>
        run(ruleGroupBodySchema, input, (parsed) =>
          client.createOrUpdateRuleGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.ruleGroupName,
            parsed.body as JsonValue
          )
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
