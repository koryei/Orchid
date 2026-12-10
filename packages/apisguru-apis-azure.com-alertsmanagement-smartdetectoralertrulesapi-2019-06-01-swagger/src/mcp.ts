import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AlertRule,
  type AlertRulePatchObject,
  type AlertRulesList,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Smart Detector Alert Rules API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-alertsmanagement-smartdetectoralertrulesapi-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/microsoft.alertsManagement/smartDetectorAlertRules";
const GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/microsoft.alertsManagement/smartDetectorAlertRules";
const RULE_PATH = `${GROUP_BASE}/{alertRuleName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group.");

const alertRuleNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the alert rule.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-06-01).");

const expandDetectorSchema = z
  .boolean()
  .optional()
  .describe("Indicates if Smart Detector should be expanded.");

const severitySchema = z.enum(["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"]).describe("The alert rule severity.");

const stateSchema = z.enum(["Enabled", "Disabled"]).describe("The alert rule state.");

const actionGroupsSchema = z
  .object({
    groupIds: z.array(z.string().min(1)).describe("The Action Group resource IDs."),
    customEmailSubject: z.string().optional().describe("An optional custom email subject."),
    customWebhookPayload: z.string().optional().describe("An optional custom web-hook payload."),
  })
  .strict();

const throttlingSchema = z
  .object({
    duration: z.string().optional().describe("The required duration (ISO8601) to wait before notifying again."),
  })
  .strict();

const detectorSchema = z
  .object({
    id: z.string().min(1).describe("The detector id."),
    name: z.string().optional(),
    description: z.string().optional(),
    imagePaths: z.array(z.string()).optional(),
    supportedResourceTypes: z.array(z.string()).optional(),
    parameters: z.record(z.object({})).optional(),
  })
  .strict();

const alertRulePropertiesSchema = z
  .object({
    state: stateSchema,
    severity: severitySchema,
    frequency: z.string().min(1).describe("The alert rule frequency in ISO8601 format."),
    detector: detectorSchema,
    scope: z.array(z.string().min(1)).describe("The alert rule resources scope."),
    actionGroups: actionGroupsSchema,
    description: z.string().optional(),
    throttling: throttlingSchema.optional(),
  })
  .strict();

const alertRuleSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.object({}).passthrough().optional(),
    type: z.string().optional(),
    properties: alertRulePropertiesSchema.optional(),
  })
  .strict();

const alertRulePatchPropertiesSchema = z
  .object({
    actionGroups: actionGroupsSchema.optional(),
    description: z.string().optional(),
    frequency: z.string().optional(),
    severity: severitySchema.optional(),
    state: stateSchema.optional(),
    throttling: throttlingSchema.optional(),
  })
  .strict();

const alertRulePatchObjectSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    tags: z.object({}).passthrough().optional(),
    type: z.string().optional(),
    properties: alertRulePatchPropertiesSchema.optional(),
  })
  .strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    expandDetector: expandDetectorSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    expandDetector: expandDetectorSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    alertRuleName: alertRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    alertRuleName: alertRuleNameSchema,
    expandDetector: expandDetectorSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const rulePatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    alertRuleName: alertRuleNameSchema,
    apiVersion: apiVersionSchema,
    body: alertRulePatchObjectSchema,
  })
  .strict();

const rulePutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    alertRuleName: alertRuleNameSchema,
    apiVersion: apiVersionSchema,
    body: alertRuleSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.message));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_alert_rules",
      description: "List all the existing Smart Detector alert rules within the subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "SmartDetectorAlertRules_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<AlertRulesList> =>
          client.listAlertRules(parsed.subscriptionId, {
            apiVersion: parsed.apiVersion,
            expandDetector: parsed.expandDetector,
          })
        ),
    },
    {
      name: "list_alert_rules_by_resource_group",
      description: "List all the existing Smart Detector alert rules within the subscription and resource group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "SmartDetectorAlertRules_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, async (parsed): Promise<AlertRulesList> =>
          client.listAlertRulesByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion, expandDetector: parsed.expandDetector }
          )
        ),
    },
    {
      name: "delete_alert_rule",
      description: "Delete an existing Smart Detector alert rule.",
      method: "DELETE",
      path: RULE_PATH,
      operationId: "SmartDetectorAlertRules_Delete",
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(ruleKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteAlertRule(ruleParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "get_alert_rule",
      description: "Get a specific Smart Detector alert rule.",
      method: "GET",
      path: RULE_PATH,
      operationId: "SmartDetectorAlertRules_Get",
      inputSchema: ruleGetSchema,
      handler: (input) =>
        run(ruleGetSchema, input, async (parsed): Promise<AlertRule> =>
          client.getAlertRule(ruleParams(parsed), {
            apiVersion: parsed.apiVersion,
            expandDetector: parsed.expandDetector,
          })
        ),
    },
    {
      name: "patch_alert_rule",
      description: "Patch a specific Smart Detector alert rule.",
      method: "PATCH",
      path: RULE_PATH,
      operationId: "SmartDetectorAlertRules_Patch",
      inputSchema: rulePatchSchema,
      handler: (input) =>
        run(rulePatchSchema, input, async (parsed): Promise<AlertRule> =>
          client.patchAlertRule(ruleParams(parsed), parsed.body as AlertRulePatchObject, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "create_or_update_alert_rule",
      description: "Create or update a Smart Detector alert rule.",
      method: "PUT",
      path: RULE_PATH,
      operationId: "SmartDetectorAlertRules_CreateOrUpdate",
      inputSchema: rulePutSchema,
      handler: (input) =>
        run(rulePutSchema, input, async (parsed): Promise<AlertRule> =>
          client.createOrUpdateAlertRule(ruleParams(parsed), parsed.body as AlertRule, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

interface RuleKey {
  subscriptionId: string;
  resourceGroupName: string;
  alertRuleName: string;
}

function ruleParams(parsed: RuleKey): RuleKey {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    alertRuleName: parsed.alertRuleName,
  };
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
