import { z } from "zod";
import {
  AlertsManagementClient,
  ApiError,
  type Alert,
  type AlertsList,
  type AlertsSummary,
  type ClientOptions,
  type OperationsList,
  type SmartGroup,
  type SmartGroupsList,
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

/** Semantic MCP server exposing every operation of the Azure Alerts Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-05-05-swagger";
const SERVER_VERSION = "2018-05-05";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");
const alertId = z.string().min(1).describe("Unique ID of an alert instance");
const smartGroupId = z.string().min(1).describe("Smart group unique id");
const alertState = z.enum(["New", "Acknowledged", "Closed"]);
const severity = z.enum(["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"]);
const monitorCondition = z.enum(["Fired", "Resolved"]);
const timeRange = z.enum(["1h", "1d", "7d", "30d"]);
const sortOrder = z.enum(["asc", "desc"]);

const alertFilters = {
  targetResource: z.string().optional().describe("Filter by target resource (full ARM ID)"),
  targetResourceType: z.string().optional().describe("Filter by target resource type"),
  targetResourceGroup: z.string().optional().describe("Filter by target resource group name"),
  monitorService: z.string().optional().describe("Filter by monitor service which generated the alert"),
  monitorCondition: monitorCondition.optional().describe("Filter by monitor condition"),
  severity: severity.optional().describe("Filter by severity"),
  alertState: alertState.optional().describe("Filter by alert state"),
  alertRule: z.string().optional().describe("Filter by specific alert rule"),
  timeRange: timeRange.optional().describe("Filter by relative time range"),
  customTimeRange: z
    .string()
    .optional()
    .describe("Filter by custom ISO-8601 time range formatted <start-time>/<end-time>"),
};

const operationsListSchema = z.object({}).strict();

const alertsGetAllSchema = z
  .object({
    subscriptionId,
    ...alertFilters,
    smartGroupId: z.string().optional().describe("Filter the alerts list by the Smart Group Id"),
    includeContext: z.boolean().optional().describe("Include context specific to the monitor service"),
    includeEgressConfig: z.boolean().optional().describe("Include egress config for portal display"),
    pageCount: z.number().int().optional().describe("Number of alerts returned per page (1-250)"),
    sortBy: z.string().optional().describe("Sort the query results by input field"),
    sortOrder: sortOrder.optional().describe("Sort the query results order"),
    select: z.string().optional().describe("Comma separated essential fields to project"),
  })
  .strict();

const alertsGetByIdSchema = z.object({ subscriptionId, alertId }).strict();

const alertsChangeStateSchema = z
  .object({ subscriptionId, alertId, newState: alertState.describe("New state of the alert") })
  .strict();

const alertsGetHistorySchema = z.object({ subscriptionId, alertId }).strict();

const alertsGetSummarySchema = z
  .object({
    subscriptionId,
    groupby: z.string().min(1).describe("Fields to group the result set by, e.g. severity,alertState"),
    includeSmartGroupsCount: z.boolean().optional().describe("Include count of the SmartGroups"),
    ...alertFilters,
  })
  .strict();

const smartGroupsGetAllSchema = z
  .object({
    subscriptionId,
    targetResource: alertFilters.targetResource,
    targetResourceGroup: alertFilters.targetResourceGroup,
    targetResourceType: alertFilters.targetResourceType,
    monitorService: alertFilters.monitorService,
    monitorCondition: alertFilters.monitorCondition,
    severity: alertFilters.severity,
    smartGroupState: alertState.optional().describe("Filter by state of the smart group"),
    timeRange: alertFilters.timeRange,
    pageCount: z.number().int().optional().describe("Number of smart groups returned per page"),
    sortBy: z.string().optional().describe("Sort the query results by input field"),
    sortOrder: sortOrder.optional().describe("Sort the query results order"),
  })
  .strict();

const smartGroupsGetByIdSchema = z.object({ subscriptionId, smartGroupId }).strict();

const smartGroupsChangeStateSchema = z
  .object({ subscriptionId, smartGroupId, newState: alertState.describe("New state of the smart group") })
  .strict();

const smartGroupsGetHistorySchema = z.object({ subscriptionId, smartGroupId }).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AlertsManagementClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "List all operations available through the Azure Alerts Management resource provider (GET /providers/Microsoft.AlertsManagement/operations).",
      method: "GET",
      path: "/providers/Microsoft.AlertsManagement/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (): Promise<OperationsList> => client.operationsList()),
    },
    {
      name: "alerts_get_all",
      description:
        "List all existing alerts of a subscription, filterable on time range, severity, state and target resource (GET .../alerts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts",
      operationId: "Alerts_GetAll",
      inputSchema: alertsGetAllSchema,
      handler: (input) =>
        run(
          alertsGetAllSchema,
          input,
          async (parsed): Promise<AlertsList> =>
            client.alertsGetAll(parsed.subscriptionId, {
              targetResource: parsed.targetResource,
              targetResourceType: parsed.targetResourceType,
              targetResourceGroup: parsed.targetResourceGroup,
              monitorService: parsed.monitorService,
              monitorCondition: parsed.monitorCondition,
              severity: parsed.severity,
              alertState: parsed.alertState,
              alertRule: parsed.alertRule,
              smartGroupId: parsed.smartGroupId,
              includeContext: parsed.includeContext,
              includeEgressConfig: parsed.includeEgressConfig,
              pageCount: parsed.pageCount,
              sortBy: parsed.sortBy,
              sortOrder: parsed.sortOrder,
              select: parsed.select,
              timeRange: parsed.timeRange,
              customTimeRange: parsed.customTimeRange,
            })
        ),
    },
    {
      name: "alerts_get_by_id",
      description: "Get information related to a specific alert (GET .../alerts/{alertId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      operationId: "Alerts_GetById",
      inputSchema: alertsGetByIdSchema,
      handler: (input) =>
        run(
          alertsGetByIdSchema,
          input,
          async (parsed): Promise<Alert> => client.alertsGetById(parsed.subscriptionId, parsed.alertId)
        ),
    },
    {
      name: "alerts_change_state",
      description: "Change the state of an alert (POST .../alerts/{alertId}/changestate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      operationId: "Alerts_ChangeState",
      inputSchema: alertsChangeStateSchema,
      handler: (input) =>
        run(
          alertsChangeStateSchema,
          input,
          async (parsed): Promise<Alert> =>
            client.alertsChangeState(parsed.subscriptionId, parsed.alertId, parsed.newState)
        ),
    },
    {
      name: "alerts_get_history",
      description:
        "Get the history of an alert, capturing monitor condition and alert state changes (GET .../alerts/{alertId}/history).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      operationId: "Alerts_GetHistory",
      inputSchema: alertsGetHistorySchema,
      handler: (input) =>
        run(alertsGetHistorySchema, input, async (parsed) =>
          client.alertsGetHistory(parsed.subscriptionId, parsed.alertId)
        ),
    },
    {
      name: "alerts_get_summary",
      description:
        "Get a summarized count of alerts grouped by parameters such as severity or alert state (GET .../alertsSummary).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary",
      operationId: "Alerts_GetSummary",
      inputSchema: alertsGetSummarySchema,
      handler: (input) =>
        run(
          alertsGetSummarySchema,
          input,
          async (parsed): Promise<AlertsSummary> =>
            client.alertsGetSummary(parsed.subscriptionId, {
              groupby: parsed.groupby,
              includeSmartGroupsCount: parsed.includeSmartGroupsCount,
              targetResource: parsed.targetResource,
              targetResourceType: parsed.targetResourceType,
              targetResourceGroup: parsed.targetResourceGroup,
              monitorService: parsed.monitorService,
              monitorCondition: parsed.monitorCondition,
              severity: parsed.severity,
              alertState: parsed.alertState,
              alertRule: parsed.alertRule,
              timeRange: parsed.timeRange,
              customTimeRange: parsed.customTimeRange,
            })
        ),
    },
    {
      name: "smart_groups_get_all",
      description: "List all Smart Groups within a specified subscription (GET .../smartGroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      operationId: "SmartGroups_GetAll",
      inputSchema: smartGroupsGetAllSchema,
      handler: (input) =>
        run(
          smartGroupsGetAllSchema,
          input,
          async (parsed): Promise<SmartGroupsList> =>
            client.smartGroupsGetAll(parsed.subscriptionId, {
              targetResource: parsed.targetResource,
              targetResourceGroup: parsed.targetResourceGroup,
              targetResourceType: parsed.targetResourceType,
              monitorService: parsed.monitorService,
              monitorCondition: parsed.monitorCondition,
              severity: parsed.severity,
              smartGroupState: parsed.smartGroupState,
              timeRange: parsed.timeRange,
              pageCount: parsed.pageCount,
              sortBy: parsed.sortBy,
              sortOrder: parsed.sortOrder,
            })
        ),
    },
    {
      name: "smart_groups_get_by_id",
      description: "Get information related to a specific Smart Group (GET .../smartGroups/{smartGroupId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      operationId: "SmartGroups_GetById",
      inputSchema: smartGroupsGetByIdSchema,
      handler: (input) =>
        run(
          smartGroupsGetByIdSchema,
          input,
          async (parsed): Promise<SmartGroup> =>
            client.smartGroupsGetById(parsed.subscriptionId, parsed.smartGroupId)
        ),
    },
    {
      name: "smart_groups_change_state",
      description: "Change the state of a Smart Group (POST .../smartGroups/{smartGroupId}/changeState).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      operationId: "SmartGroups_ChangeState",
      inputSchema: smartGroupsChangeStateSchema,
      handler: (input) =>
        run(
          smartGroupsChangeStateSchema,
          input,
          async (parsed): Promise<SmartGroup> =>
            client.smartGroupsChangeState(parsed.subscriptionId, parsed.smartGroupId, parsed.newState)
        ),
    },
    {
      name: "smart_groups_get_history",
      description:
        "Get the history of a smart group, capturing its state changes (GET .../smartGroups/{smartGroupId}/history).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      operationId: "SmartGroups_GetHistory",
      inputSchema: smartGroupsGetHistorySchema,
      handler: (input) =>
        run(smartGroupsGetHistorySchema, input, async (parsed) =>
          client.smartGroupsGetHistory(parsed.subscriptionId, parsed.smartGroupId)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AlertsManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AlertsManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AlertsManagementClient());

export type { ClientOptions };
