import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ActionRequest,
  type ActionResponse,
  type ActionsList,
  type AlertRule,
  type AlertRulesList,
  type ClientOptions,
  type DataConnector,
  type DataConnectorList,
  type OperationsList,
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

/** Semantic MCP server exposing every operation of the Azure Security Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-securityinsights-securityinsights-2020-01-01-swagger";
const SERVER_VERSION = "2020-01-01";

const subscriptionId = z
  .string()
  .regex(/^[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}$/, "Must be an Azure subscription GUID")
  .optional()
  .describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/, "Invalid resource group name")
  .optional()
  .describe("Resource group name (defaults to the client one)");
const workspaceName = z
  .string()
  .min(1)
  .max(90)
  .optional()
  .describe("Log Analytics workspace name (defaults to the client one)");
const ruleId = z.string().min(1).describe("Alert rule id (GUID or known rule name)");
const actionId = z.string().min(1).describe("Action id of the alert rule");
const dataConnectorId = z.string().min(1).describe("Data connector id");

const scopeShape = { subscriptionId, resourceGroupName, workspaceName };

const alertRule = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    kind: z.enum(["Scheduled", "MicrosoftSecurityIncidentCreation", "Fusion"]),
  })
  .passthrough()
  .describe("Alert rule payload (discriminated by kind)");

const actionRequest = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        logicAppResourceId: z.string().min(1).describe("Logic App resource id"),
        triggerUri: z.string().optional().describe("Logic App callback URL"),
      })
      .strict()
      .optional(),
  })
  .strict();

const dataConnector = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    kind: z.enum([
      "AzureActiveDirectory",
      "AzureSecurityCenter",
      "MicrosoftCloudAppSecurity",
      "ThreatIntelligence",
      "Office365",
      "AmazonWebServicesCloudTrail",
      "AzureAdvancedThreatProtection",
      "MicrosoftDefenderAdvancedThreatProtection",
    ]),
  })
  .passthrough()
  .describe("Data connector payload (discriminated by kind)");

const operationsListSchema = z.object({}).strict();
const alertRulesListSchema = z.object(scopeShape).strict();
const alertRuleGetSchema = z.object({ ...scopeShape, ruleId }).strict();
const alertRuleDeleteSchema = z.object({ ...scopeShape, ruleId }).strict();
const alertRuleCreateSchema = z.object({ ...scopeShape, ruleId, body: alertRule }).strict();
const actionsListSchema = z.object({ ...scopeShape, ruleId }).strict();
const actionGetSchema = z.object({ ...scopeShape, ruleId, actionId }).strict();
const actionDeleteSchema = z.object({ ...scopeShape, ruleId, actionId }).strict();
const actionCreateSchema = z.object({ ...scopeShape, ruleId, actionId, body: actionRequest }).strict();
const dataConnectorsListSchema = z.object(scopeShape).strict();
const dataConnectorGetSchema = z.object({ ...scopeShape, dataConnectorId }).strict();
const dataConnectorDeleteSchema = z.object({ ...scopeShape, dataConnectorId }).strict();
const dataConnectorCreateSchema = z.object({ ...scopeShape, dataConnectorId, body: dataConnector }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

const ALERT_RULES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/alertRules";
const DATA_CONNECTORS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/providers/Microsoft.SecurityInsights/dataConnectors";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "List every operation exposed by the Security Insights resource provider.",
      method: "GET",
      path: "/providers/Microsoft.SecurityInsights/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationsList> => client.listOperations()),
    },
    {
      name: "alert_rules_list",
      description: "List all alert rules configured in a Log Analytics workspace.",
      method: "GET",
      path: ALERT_RULES_PATH,
      operationId: "AlertRules_List",
      inputSchema: alertRulesListSchema,
      handler: (input) =>
        run(alertRulesListSchema, input, async (parsed): Promise<AlertRulesList> =>
          client.listAlertRules({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "alert_rules_get",
      description: "Get a single alert rule by id from a workspace.",
      method: "GET",
      path: `${ALERT_RULES_PATH}/{ruleId}`,
      operationId: "AlertRules_Get",
      inputSchema: alertRuleGetSchema,
      handler: (input) =>
        run(alertRuleGetSchema, input, async (parsed): Promise<AlertRule> =>
          client.getAlertRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            ruleId: parsed.ruleId,
          })
        ),
    },
    {
      name: "alert_rules_delete",
      description: "Delete an alert rule from a workspace.",
      method: "DELETE",
      path: `${ALERT_RULES_PATH}/{ruleId}`,
      operationId: "AlertRules_Delete",
      inputSchema: alertRuleDeleteSchema,
      handler: (input) =>
        run(alertRuleDeleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteAlertRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            ruleId: parsed.ruleId,
          });
        }),
    },
    {
      name: "alert_rules_create_or_update",
      description: "Create or update an alert rule in a workspace.",
      method: "PUT",
      path: `${ALERT_RULES_PATH}/{ruleId}`,
      operationId: "AlertRules_CreateOrUpdate",
      inputSchema: alertRuleCreateSchema,
      handler: (input) =>
        run(alertRuleCreateSchema, input, async (parsed): Promise<AlertRule> =>
          client.createOrUpdateAlertRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            ruleId: parsed.ruleId,
            body: parsed.body as AlertRule,
          })
        ),
    },
    {
      name: "actions_list_by_alert_rule",
      description: "List all automation actions attached to an alert rule.",
      method: "GET",
      path: `${ALERT_RULES_PATH}/{ruleId}/actions`,
      operationId: "Actions_ListByAlertRule",
      inputSchema: actionsListSchema,
      handler: (input) =>
        run(actionsListSchema, input, async (parsed): Promise<ActionsList> =>
          client.listActions({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            ruleId: parsed.ruleId,
          })
        ),
    },
    {
      name: "alert_rules_get_action",
      description: "Get one automation action of an alert rule.",
      method: "GET",
      path: `${ALERT_RULES_PATH}/{ruleId}/actions/{actionId}`,
      operationId: "AlertRules_GetAction",
      inputSchema: actionGetSchema,
      handler: (input) =>
        run(actionGetSchema, input, async (parsed): Promise<ActionResponse> =>
          client.getAction({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            ruleId: parsed.ruleId,
            actionId: parsed.actionId,
          })
        ),
    },
    {
      name: "alert_rules_delete_action",
      description: "Delete one automation action of an alert rule.",
      method: "DELETE",
      path: `${ALERT_RULES_PATH}/{ruleId}/actions/{actionId}`,
      operationId: "AlertRules_DeleteAction",
      inputSchema: actionDeleteSchema,
      handler: (input) =>
        run(actionDeleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteAction({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            ruleId: parsed.ruleId,
            actionId: parsed.actionId,
          });
        }),
    },
    {
      name: "alert_rules_create_or_update_action",
      description: "Create or update one automation action of an alert rule.",
      method: "PUT",
      path: `${ALERT_RULES_PATH}/{ruleId}/actions/{actionId}`,
      operationId: "AlertRules_CreateOrUpdateAction",
      inputSchema: actionCreateSchema,
      handler: (input) =>
        run(actionCreateSchema, input, async (parsed): Promise<ActionResponse> =>
          client.createOrUpdateAction({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            ruleId: parsed.ruleId,
            actionId: parsed.actionId,
            body: parsed.body as ActionRequest,
          })
        ),
    },
    {
      name: "data_connectors_list",
      description: "List all data connectors configured in a workspace.",
      method: "GET",
      path: DATA_CONNECTORS_PATH,
      operationId: "DataConnectors_List",
      inputSchema: dataConnectorsListSchema,
      handler: (input) =>
        run(dataConnectorsListSchema, input, async (parsed): Promise<DataConnectorList> =>
          client.listDataConnectors({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
          })
        ),
    },
    {
      name: "data_connectors_get",
      description: "Get a single data connector by id.",
      method: "GET",
      path: `${DATA_CONNECTORS_PATH}/{dataConnectorId}`,
      operationId: "DataConnectors_Get",
      inputSchema: dataConnectorGetSchema,
      handler: (input) =>
        run(dataConnectorGetSchema, input, async (parsed): Promise<DataConnector> =>
          client.getDataConnector({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            dataConnectorId: parsed.dataConnectorId,
          })
        ),
    },
    {
      name: "data_connectors_delete",
      description: "Delete a data connector from a workspace.",
      method: "DELETE",
      path: `${DATA_CONNECTORS_PATH}/{dataConnectorId}`,
      operationId: "DataConnectors_Delete",
      inputSchema: dataConnectorDeleteSchema,
      handler: (input) =>
        run(dataConnectorDeleteSchema, input, async (parsed): Promise<void> => {
          await client.deleteDataConnector({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            dataConnectorId: parsed.dataConnectorId,
          });
        }),
    },
    {
      name: "data_connectors_create_or_update",
      description: "Create or update a data connector in a workspace.",
      method: "PUT",
      path: `${DATA_CONNECTORS_PATH}/{dataConnectorId}`,
      operationId: "DataConnectors_CreateOrUpdate",
      inputSchema: dataConnectorCreateSchema,
      handler: (input) =>
        run(dataConnectorCreateSchema, input, async (parsed): Promise<DataConnector> =>
          client.createOrUpdateDataConnector({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            dataConnectorId: parsed.dataConnectorId,
            body: parsed.body as DataConnector,
          })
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
