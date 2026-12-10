import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ManagedRuleSetDefinitionList,
  type WebApplicationFirewallPolicy,
  type WebApplicationFirewallPolicyList,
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

/** Semantic MCP server exposing every operation of the Front Door WAF management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const MANAGED_RULE_SETS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets";
const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{policyName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_\-().]*[^.]$/)
  .describe("Name of the resource group within the Azure subscription");

const policyNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The name of the Web Application Firewall Policy.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-10-01)");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyName: policyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const actionTypeSchema = z.enum(["Allow", "Block", "Log", "Redirect"]).describe("Action to take on a rule match");

const managedRuleEnabledStateSchema = z
  .enum(["Disabled", "Enabled"])
  .describe("Enabled or disabled state of a managed rule");

const transformTypeSchema = z
  .enum(["Lowercase", "Uppercase", "Trim", "UrlDecode", "UrlEncode", "RemoveNulls"])
  .describe("Transform applied before matching");

const managedRuleExclusionSchema = z
  .object({
    matchVariable: z.enum([
      "RequestHeaderNames",
      "RequestCookieNames",
      "QueryStringArgNames",
      "RequestBodyPostArgNames",
    ]),
    selector: z.string(),
    selectorMatchOperator: z.enum(["Equals", "Contains", "StartsWith", "EndsWith", "EqualsAny"]),
  })
  .strict();

const managedRuleOverrideSchema = z
  .object({
    action: actionTypeSchema.optional(),
    enabledState: managedRuleEnabledStateSchema.optional(),
    exclusions: z.array(managedRuleExclusionSchema).optional(),
    ruleId: z.string().min(1).describe("Identifier for the managed rule"),
  })
  .strict();

const managedRuleGroupOverrideSchema = z
  .object({
    exclusions: z.array(managedRuleExclusionSchema).optional(),
    ruleGroupName: z.string().min(1).describe("The managed rule group to override"),
    rules: z.array(managedRuleOverrideSchema).optional(),
  })
  .strict();

const managedRuleSetSchema = z
  .object({
    exclusions: z.array(managedRuleExclusionSchema).optional(),
    ruleGroupOverrides: z.array(managedRuleGroupOverrideSchema).optional(),
    ruleSetType: z.string().min(1).describe("The rule set type to use"),
    ruleSetVersion: z.string().min(1).describe("The version of the rule set to use"),
  })
  .strict();

const matchConditionSchema = z
  .object({
    matchValue: z.array(z.string()).describe("List of possible match values"),
    matchVariable: z.enum([
      "RemoteAddr",
      "RequestMethod",
      "QueryString",
      "PostArgs",
      "RequestUri",
      "RequestHeader",
      "RequestBody",
      "Cookies",
      "SocketAddr",
    ]),
    negateCondition: z.boolean().optional(),
    operator: z.enum([
      "Any",
      "IPMatch",
      "GeoMatch",
      "Equal",
      "Contains",
      "LessThan",
      "GreaterThan",
      "LessThanOrEqual",
      "GreaterThanOrEqual",
      "BeginsWith",
      "EndsWith",
      "RegEx",
    ]),
    selector: z.string().optional(),
    transforms: z.array(transformTypeSchema).optional(),
  })
  .strict();

const customRuleSchema = z
  .object({
    action: actionTypeSchema,
    enabledState: z.enum(["Disabled", "Enabled"]).optional(),
    matchConditions: z.array(matchConditionSchema).describe("List of match conditions"),
    name: z.string().max(128).optional(),
    priority: z.number().int().describe("Evaluation priority, lower values are evaluated first"),
    rateLimitDurationInMinutes: z.number().int().min(0).max(5).optional(),
    rateLimitThreshold: z.number().int().min(0).optional(),
    ruleType: z.enum(["MatchRule", "RateLimitRule"]),
  })
  .strict();

const policySettingsSchema = z
  .object({
    customBlockResponseBody: z.string().optional(),
    customBlockResponseStatusCode: z.number().int().optional(),
    enabledState: z.enum(["Disabled", "Enabled"]).optional(),
    mode: z.enum(["Prevention", "Detection"]).optional(),
    redirectUrl: z.string().optional(),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional().describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    etag: z.string().optional(),
    properties: z
      .object({
        customRules: z.object({ rules: z.array(customRuleSchema).optional() }).strict().optional(),
        managedRules: z
          .object({ managedRuleSets: z.array(managedRuleSetSchema).optional() })
          .strict()
          .optional(),
        policySettings: policySettingsSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const createPolicySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyName: policyNameSchema,
    policy: policyBodySchema,
    apiVersion: apiVersionSchema,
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
      name: "managed_rule_sets_list",
      description: "Lists all available web application firewall managed rule sets.",
      method: "GET",
      path: MANAGED_RULE_SETS_PATH,
      operationId: "ManagedRuleSets_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ManagedRuleSetDefinitionList> =>
          client.listManagedRuleSets({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policies_list",
      description: "Lists all of the protection policies within a resource group.",
      method: "GET",
      path: POLICIES_PATH,
      operationId: "Policies_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<WebApplicationFirewallPolicyList> =>
          client.listPolicies(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policies_delete",
      description: "Deletes a web application firewall policy (long running operation).",
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policies_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<null> => {
          await client.deletePolicy(
            { resourceGroupName: parsed.resourceGroupName, policyName: parsed.policyName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "policies_get",
      description: "Retrieves the protection policy with the specified name within a resource group.",
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<WebApplicationFirewallPolicy> =>
          client.getPolicy(
            { resourceGroupName: parsed.resourceGroupName, policyName: parsed.policyName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "policies_create_or_update",
      description: "Creates or updates a policy with the specified rule set name within a resource group (long running).",
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policies_CreateOrUpdate",
      inputSchema: createPolicySchema,
      handler: (input) =>
        run(createPolicySchema, input, async (parsed): Promise<WebApplicationFirewallPolicy> => {
          const body: WebApplicationFirewallPolicy = parsed.policy;
          return client.createOrUpdatePolicy(
            { resourceGroupName: parsed.resourceGroupName, policyName: parsed.policyName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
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
