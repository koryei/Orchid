import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type WebApplicationFirewallPolicy,
  type WebApplicationFirewallPolicyListResult,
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

/** Semantic MCP server exposing every operation of the WAF policy API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-webapplicationfirewall-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const POLICIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies";
const POLICY_PATH = `${POLICIES_PATH}/{policyName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const policyNameSchema = z.string().min(1).max(128).describe("The name of the protection policy");

const matchConditionSchema = z
  .object({
    matchValue: z.array(z.string()).describe("Match value"),
    matchVariable: z
      .enum([
        "RemoteAddr",
        "RequestMethod",
        "QueryString",
        "PostArgs",
        "RequestUri",
        "RequestHeader",
        "RequestBody",
      ])
      .describe("Match variable"),
    negateCondition: z.boolean().optional().describe("Describes if this is negate condition or not"),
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
      ])
      .describe("Describes operator to be matched"),
    selector: z
      .string()
      .optional()
      .describe("Name of selector in RequestHeader or RequestBody to be matched"),
  })
  .strict();

const customRuleSchema = z
  .object({
    action: z.enum(["Allow", "Block", "Log"]).describe("Type of action"),
    etag: z.string().optional(),
    matchConditions: z.array(matchConditionSchema).describe("List of match conditions"),
    name: z.string().max(128).optional().describe("Name of the rule unique within a policy"),
    priority: z.number().int().describe("Priority of the rule"),
    rateLimitDurationInMinutes: z.number().int().optional(),
    rateLimitThreshold: z.number().int().optional(),
    ruleType: z.enum(["MatchRule", "RateLimitRule"]).describe("Describes type of rule"),
    transforms: z
      .array(
        z.enum([
          "Lowercase",
          "Uppercase",
          "Trim",
          "UrlDecode",
          "UrlEncode",
          "RemoveNulls",
          "HtmlEntityDecode",
        ])
      )
      .optional()
      .describe("List of transforms"),
  })
  .strict();

const managedRuleSetSchema = z
  .object({
    priority: z.number().int().optional(),
    ruleSetType: z.string().min(1).describe("RuleSetType - AzureManagedRuleSet or OWASP RuleSets"),
    version: z.number().int().optional(),
    ruleGroupOverrides: z
      .array(
        z
          .object({
            action: z.enum(["Allow", "Block", "Log"]),
            ruleGroupOverride: z.enum(["SqlInjection", "XSS"]),
          })
          .strict()
      )
      .optional(),
  })
  .strict();

const policyBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        customRules: z
          .object({ rules: z.array(customRuleSchema).optional() })
          .strict()
          .optional(),
        managedRules: z
          .object({ ruleSets: z.array(managedRuleSetSchema).optional() })
          .strict()
          .optional(),
        policySettings: z
          .object({
            enabledState: z.enum(["Disabled", "Enabled"]).optional(),
            mode: z.enum(["Prevention", "Detection"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const policiesListSchema = z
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

const policyCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    policyName: policyNameSchema,
    apiVersion: apiVersionSchema,
    body: policyBodySchema.describe("Policy to be created"),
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
      name: "policies_list",
      description:
        "Lists all of the protection policies within a resource group from GET " + `${POLICIES_PATH}.`,
      method: "GET",
      path: POLICIES_PATH,
      operationId: "Policies_List",
      inputSchema: policiesListSchema,
      handler: (input) =>
        run(policiesListSchema, input, async (parsed): Promise<WebApplicationFirewallPolicyListResult> =>
          client.policiesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policies_get",
      description:
        "Retrieves a protection policy with the specified name within a resource group from GET " +
        `${POLICY_PATH}.`,
      method: "GET",
      path: POLICY_PATH,
      operationId: "Policies_Get",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<WebApplicationFirewallPolicy> =>
          client.policiesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            policyName: parsed.policyName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "policies_create_or_update",
      description:
        "Creates or updates a policy with the specified rule set name within a resource group from PUT " +
        `${POLICY_PATH}.`,
      method: "PUT",
      path: POLICY_PATH,
      operationId: "Policies_CreateOrUpdate",
      inputSchema: policyCreateSchema,
      handler: (input) =>
        run(policyCreateSchema, input, async (parsed): Promise<WebApplicationFirewallPolicy> =>
          client.policiesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            policyName: parsed.policyName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "policies_delete",
      description:
        "Deletes a protection policy from DELETE " + `${POLICY_PATH}. Returns null on success.`,
      method: "DELETE",
      path: POLICY_PATH,
      operationId: "Policies_Delete",
      inputSchema: policySchema,
      handler: (input) =>
        run(policySchema, input, async (parsed): Promise<null> => {
          await client.policiesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            policyName: parsed.policyName,
            apiVersion: parsed.apiVersion,
          });
          return null;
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
