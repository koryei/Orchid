import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AlertsGetAllParams,
  type AlertsGetSummaryParams,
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

/** Semantic MCP server exposing every operation of the Alerts Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const alertStateSchema = z.enum(["New", "Acknowledged", "Closed"]);
const monitorConditionSchema = z.enum(["Fired", "Resolved"]);
const severitySchema = z.enum(["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"]);
const timeRangeSchema = z.enum(["1h", "1d", "7d", "30d"]);
const sortOrderSchema = z.enum(["asc", "desc"]);
const monitorServiceSchema = z.enum([
  "Application Insights",
  "ActivityLog Administrative",
  "ActivityLog Security",
  "ActivityLog Recommendation",
  "ActivityLog Policy",
  "ActivityLog Autoscale",
  "Log Analytics",
  "Nagios",
  "Platform",
  "SCOM",
  "ServiceHealth",
  "SmartDetector",
  "VM Insights",
  "Zabbix",
  "Resource Health",
]);
const alertsSortBySchema = z.enum([
  "name",
  "severity",
  "alertState",
  "monitorCondition",
  "targetResource",
  "targetResourceName",
  "targetResourceGroup",
  "targetResourceType",
  "startDateTime",
  "lastModifiedDateTime",
]);
const smartGroupsSortBySchema = z.enum(["alertsCount", "state", "severity", "startDateTime", "lastModifiedDateTime"]);
const summaryGroupBySchema = z.enum([
  "severity",
  "alertState",
  "monitorCondition",
  "monitorService",
  "signalType",
  "alertRule",
]);

const scopeSchema = z
  .string()
  .min(1)
  .describe("ARM resource id scope, e.g. subscriptions/{subscriptionId} or a full resource id");
const subscriptionIdSchema = z.string().min(1).describe("Azure subscription id");
const smartGroupIdSchema = z.string().min(1).describe("Smart group unique id");
const alertIdSchema = z.string().min(1).describe("Unique id of an alert instance");
const pageCountSchema = z
  .number()
  .int()
  .min(1)
  .max(250)
  .optional()
  .describe("Number of items per page (1-250)");
const customTimeRangeSchema = z
  .string()
  .min(3)
  .optional()
  .describe("Custom time range as <start-time>/<end-time> in ISO-8601, within 30 days");

const operationsListSchema = z.object({}).strict();

const smartGroupsGetAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    targetResource: z.string().optional().describe("Filter by target resource (full ARM id)"),
    targetResourceGroup: z.string().optional().describe("Filter by target resource group name"),
    targetResourceType: z.string().optional().describe("Filter by target resource type"),
    monitorService: monitorServiceSchema.optional().describe("Filter by monitor service"),
    monitorCondition: monitorConditionSchema.optional().describe("Filter by monitor condition"),
    severity: severitySchema.optional().describe("Filter by severity"),
    smartGroupState: alertStateSchema.optional().describe("Filter by smart group state"),
    timeRange: timeRangeSchema.optional().describe("Relative time range filter"),
    pageCount: pageCountSchema,
    sortBy: smartGroupsSortBySchema.optional().describe("Field to sort the results by"),
    sortOrder: sortOrderSchema.optional().describe("Sort direction"),
  })
  .strict();

const smartGroupIdSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    smartGroupId: smartGroupIdSchema,
  })
  .strict();

const smartGroupsChangeStateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    smartGroupId: smartGroupIdSchema,
    newState: alertStateSchema.describe("New state of the smart group"),
  })
  .strict();

const alertIdSchemaInput = z
  .object({
    scope: scopeSchema,
    alertId: alertIdSchema,
  })
  .strict();

const alertsGetAllSchema = z
  .object({
    scope: scopeSchema,
    targetResource: z.string().optional().describe("Filter by target resource (full ARM id)"),
    targetResourceType: z.string().optional().describe("Filter by target resource type"),
    targetResourceGroup: z.string().optional().describe("Filter by target resource group name"),
    monitorService: monitorServiceSchema.optional().describe("Filter by monitor service"),
    monitorCondition: monitorConditionSchema.optional().describe("Filter by monitor condition"),
    severity: severitySchema.optional().describe("Filter by severity"),
    alertState: alertStateSchema.optional().describe("Filter by alert state"),
    alertRule: z.string().optional().describe("Filter by specific alert rule"),
    smartGroupId: z.string().optional().describe("Filter by smart group id"),
    includeContext: z.boolean().optional().describe("Include monitor-service specific context"),
    includeEgressConfig: z.boolean().optional().describe("Include egress config"),
    pageCount: pageCountSchema,
    sortBy: alertsSortBySchema.optional().describe("Field to sort the results by"),
    sortOrder: sortOrderSchema.optional().describe("Sort direction"),
    select: z.string().optional().describe("Comma separated essentials fields to project"),
    timeRange: timeRangeSchema.optional().describe("Relative time range filter"),
    customTimeRange: customTimeRangeSchema,
  })
  .strict();

const alertsChangeStateSchema = z
  .object({
    scope: scopeSchema,
    alertId: alertIdSchema,
    newState: alertStateSchema.describe("New state of the alert"),
  })
  .strict();

const alertsGetSummarySchema = z
  .object({
    scope: scopeSchema,
    groupby: z
      .union([summaryGroupBySchema, z.array(summaryGroupBySchema).min(1), z.string().min(1)])
      .describe("Field(s) to group the summary by, e.g. severity,alertState"),
    includeSmartGroupsCount: z.boolean().optional().describe("Include smart groups count in the summary"),
    targetResource: z.string().optional().describe("Filter by target resource (full ARM id)"),
    targetResourceType: z.string().optional().describe("Filter by target resource type"),
    targetResourceGroup: z.string().optional().describe("Filter by target resource group name"),
    monitorService: monitorServiceSchema.optional().describe("Filter by monitor service"),
    monitorCondition: monitorConditionSchema.optional().describe("Filter by monitor condition"),
    severity: severitySchema.optional().describe("Filter by severity"),
    alertState: alertStateSchema.optional().describe("Filter by alert state"),
    alertRule: z.string().optional().describe("Filter by specific alert rule"),
    timeRange: timeRangeSchema.optional().describe("Relative time range filter"),
    customTimeRange: customTimeRangeSchema,
  })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(`Invalid input: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`));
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
      name: "operations_list",
      description: "List all operations available through the Azure Alerts Management resource provider.",
      method: "GET",
      path: "/providers/Microsoft.AlertsManagement/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) => run(operationsListSchema, input, async () => client.operationsList()),
    },
    {
      name: "smart_groups_get_all",
      description: "List every smart group in a subscription, filtered and sorted by the given query parameters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      operationId: "SmartGroups_GetAll",
      inputSchema: smartGroupsGetAllSchema,
      handler: (input) =>
        run(smartGroupsGetAllSchema, input, async (parsed) =>
          client.smartGroupsGetAll({
            subscriptionId: parsed.subscriptionId,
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
      description: "Get the smart group with the given id.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      operationId: "SmartGroups_GetById",
      inputSchema: smartGroupIdSchemaInput,
      handler: (input) =>
        run(smartGroupIdSchemaInput, input, async (parsed) =>
          client.smartGroupsGetById({
            subscriptionId: parsed.subscriptionId,
            smartGroupId: parsed.smartGroupId,
          })
        ),
    },
    {
      name: "smart_groups_change_state",
      description: "Change the state (New/Acknowledged/Closed) of a smart group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      operationId: "SmartGroups_ChangeState",
      inputSchema: smartGroupsChangeStateSchema,
      handler: (input) =>
        run(smartGroupsChangeStateSchema, input, async (parsed) =>
          client.smartGroupsChangeState({
            subscriptionId: parsed.subscriptionId,
            smartGroupId: parsed.smartGroupId,
            newState: parsed.newState,
          })
        ),
    },
    {
      name: "smart_groups_get_history",
      description: "Get the state-change history of a smart group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      operationId: "SmartGroups_GetHistory",
      inputSchema: smartGroupIdSchemaInput,
      handler: (input) =>
        run(smartGroupIdSchemaInput, input, async (parsed) =>
          client.smartGroupsGetHistory({
            subscriptionId: parsed.subscriptionId,
            smartGroupId: parsed.smartGroupId,
          })
        ),
    },
    {
      name: "alerts_get_all",
      description: "List existing alerts in a scope, filtered on time range, severity, state and more.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts",
      operationId: "Alerts_GetAll",
      inputSchema: alertsGetAllSchema,
      handler: (input) =>
        run(alertsGetAllSchema, input, async (parsed) => {
          const params: AlertsGetAllParams = {
            scope: parsed.scope,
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
          };
          return client.alertsGetAll(params);
        }),
    },
    {
      name: "alerts_get_by_id",
      description: "Get a specific alert by id within a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      operationId: "Alerts_GetById",
      inputSchema: alertIdSchemaInput,
      handler: (input) =>
        run(alertIdSchemaInput, input, async (parsed) =>
          client.alertsGetById({ scope: parsed.scope, alertId: parsed.alertId })
        ),
    },
    {
      name: "alerts_change_state",
      description: "Change the state (New/Acknowledged/Closed) of a specific alert.",
      method: "POST",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      operationId: "Alerts_ChangeState",
      inputSchema: alertsChangeStateSchema,
      handler: (input) =>
        run(alertsChangeStateSchema, input, async (parsed) =>
          client.alertsChangeState({ scope: parsed.scope, alertId: parsed.alertId, newState: parsed.newState })
        ),
    },
    {
      name: "alerts_get_history",
      description: "Get the history of a specific alert (monitor condition, state and action rule changes).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      operationId: "Alerts_GetHistory",
      inputSchema: alertIdSchemaInput,
      handler: (input) =>
        run(alertIdSchemaInput, input, async (parsed) =>
          client.alertsGetHistory({ scope: parsed.scope, alertId: parsed.alertId })
        ),
    },
    {
      name: "alerts_get_summary",
      description: "Get a summarized count of alerts grouped by the requested fields.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alertsSummary",
      operationId: "Alerts_GetSummary",
      inputSchema: alertsGetSummarySchema,
      handler: (input) =>
        run(alertsGetSummarySchema, input, async (parsed) => {
          const params: AlertsGetSummaryParams = {
            scope: parsed.scope,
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
          };
          return client.alertsGetSummary(params);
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
