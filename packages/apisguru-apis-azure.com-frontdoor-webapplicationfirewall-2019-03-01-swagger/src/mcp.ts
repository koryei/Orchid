import { z } from "zod";
import {
  ApiError,
  WebApplicationFirewallClient,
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

/** Semantic MCP server exposing every operation of the Web Application Firewall API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("Name of the Resource group within the Azure subscription.");
const apiVersionSchema = z.string().min(1).optional().describe("Client API version; defaults to 2019-03-01.");
const policyNameSchema = z.string().min(1).max(128).describe("The name of the Web Application Firewall Policy.");

const actionTypeSchema = z
  .enum(["Allow", "Block", "Log", "Redirect"])
  .describe("Defines the action to take on rule match.");
const enabledStateSchema = z
  .enum(["Disabled", "Enabled"])
  .describe("Describes if the entity is enabled or disabled.");
const transformTypeSchema = z
  .enum(["Lowercase", "Uppercase", "Trim", "UrlDecode", "UrlEncode", "RemoveNulls"])
  .describe("Describes what transforms are applied before matching.");

const matchConditionSchema = z
  .object({
    matchValue: z.array(z.string()).describe("List of possible match values."),
    matchVariable: z
      .enum([
        "RemoteAddr",
        "RequestMethod",
        "QueryString",
        "PostArgs",
        "RequestUri",
        "RequestHeader",
        "RequestBody",
        "Cookies",
        "SocketAddr",
      ])
      .describe("Request variable to compare with."),
    negateCondition: z
      .boolean()
      .optional()
      .describe("Describes if the result of this condition should be negated."),
    operator: z
      .enum([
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
      ])
      .describe("Comparison type to use for matching with the variable value."),
    selector: z
      .string()
      .optional()
      .describe("Match against a specific key from the query string, post args, header or cookies."),
    transforms: z.array(transformTypeSchema).optional().describe("List of transforms."),
  })
  .strict();

const customRuleSchema = z
  .object({
    action: actionTypeSchema,
    enabledState: enabledStateSchema.optional(),
    matchConditions: z.array(matchConditionSchema).describe("List of match conditions."),
    name: z.string().max(128).optional().describe("Describes the name of the rule."),
    priority: z.number().int().describe("Priority of the rule; lower values are evaluated first."),
    rateLimitDurationInMinutes: z
      .number()
      .int()
      .min(0)
      .max(5)
      .optional()
      .describe("Time window for resetting the rate limit count."),
    rateLimitThreshold: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Number of allowed requests per client within the time window."),
    ruleType: z.enum(["MatchRule", "RateLimitRule"]).describe("Describes type of rule."),
  })
  .strict();

const customRuleListSchema = z
  .object({ rules: z.array(customRuleSchema).optional().describe("List of rules.") })
  .strict();

const managedRuleOverrideSchema = z
  .object({
    action: actionTypeSchema.optional(),
    enabledState: enabledStateSchema.optional(),
    ruleId: z.string().describe("Identifier for the managed rule."),
  })
  .strict();

const managedRuleGroupOverrideSchema = z
  .object({
    ruleGroupName: z.string().describe("Describes the managed rule group to override."),
    rules: z.array(managedRuleOverrideSchema).optional().describe("List of rules that will be disabled."),
  })
  .strict();

const managedRuleSetSchema = z
  .object({
    ruleGroupOverrides: z
      .array(managedRuleGroupOverrideSchema)
      .optional()
      .describe("Rule group overrides for the rule set."),
    ruleSetType: z.string().describe("Defines the rule set type to use."),
    ruleSetVersion: z.string().describe("Defines the version of the rule set to use."),
  })
  .strict();

const managedRuleSetListSchema = z
  .object({ managedRuleSets: z.array(managedRuleSetSchema).optional().describe("List of rule sets.") })
  .strict();

const policySettingsSchema = z
  .object({
    customBlockResponseBody: z
      .string()
      .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/)
      .optional()
      .describe("Base64 encoded response body used when the action type is block."),
    customBlockResponseStatusCode: z
      .number()
      .int()
      .optional()
      .describe("Response status code used when the action type is block."),
    enabledState: enabledStateSchema.optional(),
    mode: z
      .enum(["Prevention", "Detection"])
      .optional()
      .describe("Detection or prevention mode at policy level."),
    redirectUrl: z
      .string()
      .optional()
      .describe("Redirect URL for the client when the action type is redirect."),
  })
  .strict();

const frontendEndpointLinkSchema = z
  .object({ id: z.string().optional().describe("Resource ID.") })
  .strict();

const policyPropertiesSchema = z
  .object({
    customRules: customRuleListSchema.optional(),
    frontendEndpointLinks: z.array(frontendEndpointLinkSchema).optional(),
    managedRules: managedRuleSetListSchema.optional(),
    policySettings: policySettingsSchema.optional(),
    provisioningState: z.string().optional(),
    resourceState: z
      .enum(["Creating", "Enabling", "Enabled", "Disabling", "Disabled", "Deleting"])
      .optional()
      .describe("Resource status of the policy."),
  })
  .strict();

const policySchema: z.ZodType<WebApplicationFirewallPolicy> = z
  .object({
    etag: z.string().optional().describe("Unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: policyPropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const listManagedRuleSetsSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const listPoliciesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyName: policyNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const policyCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyName: policyNameSchema,
    apiVersion: apiVersionSchema,
    body: policySchema.describe("Policy to be created."),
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
export function createMcpTools(client: WebApplicationFirewallClient): readonly McpTool[] {
  return [
    {
      name: "managed_rule_sets_list",
      description: "Lists all available managed rule sets.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets",
      operationId: "ManagedRuleSets_List",
      inputSchema: listManagedRuleSetsSchema,
      handler: (input) =>
        run(
          listManagedRuleSetsSchema,
          input,
          async (parsed): Promise<ManagedRuleSetDefinitionList> =>
            client.listManagedRuleSets(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "policies_list",
      description: "Lists all of the protection policies within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies",
      operationId: "Policies_List",
      inputSchema: listPoliciesSchema,
      handler: (input) =>
        run(
          listPoliciesSchema,
          input,
          async (parsed): Promise<WebApplicationFirewallPolicyList> =>
            client.listPolicies(parsed.subscriptionId, parsed.resourceGroupName, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "policies_delete",
      description: "Deletes the protection policy with the specified name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
      operationId: "Policies_Delete",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(policyKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePolicy(parsed.subscriptionId, parsed.resourceGroupName, parsed.policyName, {
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "policies_get",
      description: "Retrieves the protection policy with the specified name within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
      operationId: "Policies_Get",
      inputSchema: policyKeySchema,
      handler: (input) =>
        run(
          policyKeySchema,
          input,
          async (parsed): Promise<WebApplicationFirewallPolicy> =>
            client.getPolicy(parsed.subscriptionId, parsed.resourceGroupName, parsed.policyName, {
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "policies_create_or_update",
      description: "Creates or updates the protection policy with the specified name within a resource group.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
      operationId: "Policies_CreateOrUpdate",
      inputSchema: policyCreateSchema,
      handler: (input) =>
        run(
          policyCreateSchema,
          input,
          async (parsed): Promise<WebApplicationFirewallPolicy> =>
            client.createOrUpdatePolicy(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.policyName,
              parsed.body,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WebApplicationFirewallClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WebApplicationFirewallClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WebApplicationFirewallClient());
