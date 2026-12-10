import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type AlertRule,
  type AlertRuleSeverity,
  type AlertRuleState,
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

/** Semantic MCP server exposing every operation of the Smart Detector API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-alertsmanagement-smartdetectoralertrulesapi-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    apiVersion: z.string().min(1).optional().describe("Client API version override."),
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    apiVersion: z.string().min(1).optional().describe("Client API version override."),
  })
  .strict();

const alertRuleSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    alertRuleName: z.string().min(1).describe("The name of the alert rule."),
    apiVersion: z.string().min(1).optional().describe("Client API version override."),
  })
  .strict();

const getSchema = alertRuleSchema
  .extend({
    expandDetector: z
      .boolean()
      .optional()
      .describe("Indicates if the Smart Detector should be expanded."),
  })
  .strict();

const actionGroupsSchema = z
  .object({
    groupIds: z.array(z.string().min(1)).describe("The Action Group resource IDs."),
    customEmailSubject: z.string().optional(),
    customWebhookPayload: z.string().optional(),
  })
  .strict();

const detectorSchema = z
  .object({
    id: z.string().min(1).describe("The detector id."),
    name: z.string().optional(),
    description: z.string().optional(),
    imagePaths: z.array(z.string()).optional(),
    supportedResourceTypes: z.array(z.string()).optional(),
    parameters: z.record(z.record(z.unknown())).optional(),
  })
  .strict();

const alertRulePropertiesSchema = z
  .object({
    state: z.enum(["Enabled", "Disabled"]),
    severity: z.enum(["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"]),
    frequency: z.string().min(1).describe("ISO8601 duration, minimum 5 minutes."),
    detector: detectorSchema,
    scope: z.array(z.string()),
    actionGroups: actionGroupsSchema,
    description: z.string().optional(),
    throttling: z.object({ duration: z.string().optional() }).strict().optional(),
  })
  .strict();

const alertRuleSchemaBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: alertRulePropertiesSchema,
  })
  .strict();

const createOrUpdateSchema = alertRuleSchema
  .extend({ body: alertRuleSchemaBody })
  .strict();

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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "smart_detector_alert_rules_list",
      description: "List all Smart Detector alert rules within a subscription.",
      ...endpoint("SmartDetectorAlertRules_List"),
      operationId: "SmartDetectorAlertRules_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.listAlertRules(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "smart_detector_alert_rules_list_by_resource_group",
      description: "List all Smart Detector alert rules within a subscription and resource group.",
      ...endpoint("SmartDetectorAlertRules_ListByResourceGroup"),
      operationId: "SmartDetectorAlertRules_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) =>
          client.listAlertRulesByResourceGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "smart_detector_alert_rules_get",
      description: "Get a specific Smart Detector alert rule.",
      ...endpoint("SmartDetectorAlertRules_Get"),
      operationId: "SmartDetectorAlertRules_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed) =>
          client.getAlertRule(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              alertRuleName: parsed.alertRuleName,
              expandDetector: parsed.expandDetector,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "smart_detector_alert_rules_create_or_update",
      description: "Create or update a Smart Detector alert rule.",
      ...endpoint("SmartDetectorAlertRules_CreateOrUpdate"),
      operationId: "SmartDetectorAlertRules_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdateAlertRule(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              alertRuleName: parsed.alertRuleName,
              body: parsed.body as AlertRule,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "smart_detector_alert_rules_delete",
      description: "Delete an existing Smart Detector alert rule.",
      ...endpoint("SmartDetectorAlertRules_Delete"),
      operationId: "SmartDetectorAlertRules_Delete",
      inputSchema: alertRuleSchema,
      handler: (input) =>
        run(alertRuleSchema, input, async (parsed) => {
          await client.deleteAlertRule(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              alertRuleName: parsed.alertRuleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: parsed.alertRuleName };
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

export type { AlertRule, AlertRuleSeverity, AlertRuleState, ClientOptions };
