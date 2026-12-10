import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FirewallPolicy,
  type FirewallPolicyRuleGroup,
  type TagsObject,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-firewallpolicy-2019-06-01-swagger";
const SERVER_VERSION = "2019-06-01";

const SUBSCRIPTION = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const RESOURCE_GROUP = z.string().min(1).describe("The name of the resource group.");
const POLICY_NAME = z.string().min(1).describe("The name of the Firewall Policy.");
const RULE_GROUP_NAME = z.string().min(1).describe("The name of the FirewallPolicyRuleGroup.");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict()
  .describe("Reference to another subresource.");

const tagsSchema = z
  .record(z.string())
  .describe("Resource tags.")
  .optional();

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("Resource location."),
    tags: tagsSchema,
    etag: z.string().optional(),
    properties: z
      .object({
        basePolicy: subResourceSchema.optional(),
        threatIntelMode: z.enum(["Alert", "Deny", "Off"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("FirewallPolicy Resource.");

const ruleGroupBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        priority: z.number().int().min(100).max(65000).optional(),
        rules: z
          .array(
            z
              .object({
                name: z.string().optional(),
                priority: z.number().int().min(100).max(65000).optional(),
                ruleType: z.enum(["FirewallPolicyNatRule", "FirewallPolicyFilterRule"]),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Rule Group resource.");

const tagsBodySchema = z
  .object({ tags: z.record(z.string()).optional() })
  .strict()
  .describe("Tags object for patch operations.");

const listAllSchema = z.object({ subscriptionId: SUBSCRIPTION }).strict();

const listSchema = z
  .object({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP })
  .strict();

const policyKeySchema = z
  .object({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    firewallPolicyName: POLICY_NAME,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    firewallPolicyName: POLICY_NAME,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    firewallPolicyName: POLICY_NAME,
    body: policyBodySchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    firewallPolicyName: POLICY_NAME,
    body: tagsBodySchema,
  })
  .strict();

const ruleGroupKeySchema = z
  .object({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    firewallPolicyName: POLICY_NAME,
    ruleGroupName: RULE_GROUP_NAME,
  })
  .strict();

const ruleGroupCreateSchema = z
  .object({
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    firewallPolicyName: POLICY_NAME,
    ruleGroupName: RULE_GROUP_NAME,
    body: ruleGroupBodySchema,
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
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, (parsed) => client.listAllFirewallPolicies(parsed.subscriptionId)),
    },
    {
      name: "firewall_policies_list",
      description:
        "Lists all Firewall Policies in a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies",
      operationId: "FirewallPolicies_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
          client.listFirewallPolicies(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "firewall_policies_delete",
      description: "Deletes the specified Firewall Policy (long-running operation).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_Delete",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(policyKeySchema, input, async (parsed): Promise<string> => {
          await client.deleteFirewallPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName
          );
          return "deleted";
        }),
    },
    {
      name: "firewall_policies_get",
      description: "Gets the specified Firewall Policy, optionally expanding referenced resources.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (parsed): Promise<FirewallPolicy> =>
          client.getFirewallPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.expand === undefined ? {} : { expand: parsed.expand }
          )
        ),
    },
    {
      name: "firewall_policies_update_tags",
      description: "Updates a Firewall Policy Tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed): Promise<FirewallPolicy> =>
          client.updateFirewallPolicyTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "firewall_policies_create_or_update",
      description: "Creates or updates the specified Firewall Policy (long-running operation).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}",
      operationId: "FirewallPolicies_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<FirewallPolicy> =>
          client.createOrUpdateFirewallPolicy(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.body as FirewallPolicy
          )
        ),
    },
    {
      name: "firewall_policy_rule_groups_list",
      description: "Lists all FirewallPolicyRuleGroups in a FirewallPolicy resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups",
      operationId: "FirewallPolicyRuleGroups_List",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(policyKeySchema, input, (parsed) =>
          client.listFirewallPolicyRuleGroups(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName
          )
        ),
    },
    {
      name: "firewall_policy_rule_groups_delete",
      description: "Deletes the specified FirewallPolicyRuleGroup (long-running operation).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
      operationId: "FirewallPolicyRuleGroups_Delete",
      inputSchema: ruleGroupKeySchema,
      handler: (input) =>
        run(ruleGroupKeySchema, input, async (parsed): Promise<string> => {
          await client.deleteFirewallPolicyRuleGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.ruleGroupName
          );
          return "deleted";
        }),
    },
    {
      name: "firewall_policy_rule_groups_get",
      description: "Gets the specified FirewallPolicyRuleGroup.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
      operationId: "FirewallPolicyRuleGroups_Get",
      inputSchema: ruleGroupKeySchema,
      handler: (input) =>
        run(ruleGroupKeySchema, input, (parsed): Promise<FirewallPolicyRuleGroup> =>
          client.getFirewallPolicyRuleGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.ruleGroupName
          )
        ),
    },
    {
      name: "firewall_policy_rule_groups_create_or_update",
      description: "Creates or updates the specified FirewallPolicyRuleGroup (long-running operation).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}/ruleGroups/{ruleGroupName}",
      operationId: "FirewallPolicyRuleGroups_CreateOrUpdate",
      inputSchema: ruleGroupCreateSchema,
      handler: (input) =>
        run(ruleGroupCreateSchema, input, (parsed): Promise<FirewallPolicyRuleGroup> =>
          client.createOrUpdateFirewallPolicyRuleGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.firewallPolicyName,
            parsed.ruleGroupName,
            parsed.body as FirewallPolicyRuleGroup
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
