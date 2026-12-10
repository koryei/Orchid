import { z } from "zod";
import {
  ALERT_STATES,
  ApiError,
  MONITOR_CONDITIONS,
  MONITOR_SERVICES,
  OrchidClient,
  SEVERITIES,
  TIME_RANGES,
  type Alert,
  type AlertModification,
  type AlertsList,
  type AlertsSummary,
  type ClientOptions,
  type OperationsList,
  type SmartGroup,
  type SmartGroupModification,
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

/** One semantic tool summary as returned by `listTools()`. */
export interface McpToolInfo<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: Schema;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> extends McpToolInfo<Schema> {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Alerts Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("api-version query parameter, defaults to 2019-03-01-preview");

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client default");

const scope = z
  .string()
  .min(1)
  .optional()
  .describe("ARM resource id scope, e.g. subscriptions/<id>/resourceGroups/<rg>/providers/<ns>/<type>/<name>");

const alertStateEnum = z.enum(ALERT_STATES);
const monitorConditionEnum = z.enum(MONITOR_CONDITIONS);
const severityEnum = z.enum(SEVERITIES);
const timeRangeEnum = z.enum(TIME_RANGES);
const monitorServiceEnum = z.enum(MONITOR_SERVICES);
const sortOrderEnum = z.enum(["asc", "desc"]);

const operationsListSchema = z.object({ apiVersion }).strict();

const smartGroupsGetAllSchema = z
  .object({
    subscriptionId,
    targetResource: z.string().min(1).optional().describe("Filter by target resource (full ARM id)"),
    targetResourceGroup: z.string().min(1).optional().describe("Filter by target resource group name"),
    targetResourceType: z.string().min(1).optional().describe("Filter by target resource type"),
    monitorService: monitorServiceEnum.optional(),
    monitorCondition: monitorConditionEnum.optional(),
    severity: severityEnum.optional(),
    smartGroupState: alertStateEnum.optional(),
    timeRange: timeRangeEnum.optional(),
    pageCount: z.number().int().positive().describe("Number of results per page").optional(),
    sortBy: z
      .enum(["alertsCount", "state", "severity", "startDateTime", "lastModifiedDateTime"])
      .optional()
      .describe("Sort field for smart groups"),
    sortOrder: sortOrderEnum.optional(),
    apiVersion,
  })
  .strict();

const smartGroupIdSchema = z
  .object({
    subscriptionId,
    smartGroupId: z.string().min(1).describe("Smart group unique id"),
    apiVersion,
  })
  .strict();

const smartGroupsChangeStateSchema = z
  .object({
    subscriptionId,
    smartGroupId: z.string().min(1).describe("Smart group unique id"),
    newState: alertStateEnum.describe("New state of the smart group"),
    apiVersion,
  })
  .strict();

const alertsGetAllSchema = z
  .object({
    scope,
    targetResource: z.string().min(1).optional(),
    targetResourceType: z.string().min(1).optional(),
    targetResourceGroup: z.string().min(1).optional(),
    monitorService: monitorServiceEnum.optional(),
    monitorCondition: monitorConditionEnum.optional(),
    severity: severityEnum.optional(),
    alertState: alertStateEnum.optional(),
    alertRule: z.string().min(1).optional(),
    smartGroupId: z.string().min(1).optional().describe("Filter alerts by smart group id"),
    includeContext: z.boolean().optional(),
    includeEgressConfig: z.boolean().optional(),
    pageCount: z.number().int().positive().max(250).optional(),
    sortBy: z
      .enum([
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
      ])
      .optional(),
    sortOrder: sortOrderEnum.optional(),
    select: z.string().min(1).optional().describe("Comma separated essentials fields to project"),
    timeRange: timeRangeEnum.optional(),
    customTimeRange: z.string().min(1).optional().describe("<start-time>/<end-time> in ISO-8601"),
    apiVersion,
  })
  .strict();

const alertIdSchema = z
  .object({
    scope,
    alertId: z.string().min(1).describe("Unique id of an alert instance"),
    apiVersion,
  })
  .strict();

const alertsChangeStateSchema = z
  .object({
    scope,
    alertId: z.string().min(1).describe("Unique id of an alert instance"),
    newState: alertStateEnum.describe("New state of the alert"),
    apiVersion,
  })
  .strict();

const alertsGetSummarySchema = z
  .object({
    scope,
    groupby: z.string().min(1).describe("Comma separated grouping fields, e.g. severity,alertState"),
    includeSmartGroupsCount: z.boolean().optional(),
    targetResource: z.string().min(1).optional(),
    targetResourceType: z.string().min(1).optional(),
    targetResourceGroup: z.string().min(1).optional(),
    monitorService: monitorServiceEnum.optional(),
    monitorCondition: monitorConditionEnum.optional(),
    severity: severityEnum.optional(),
    alertState: alertStateEnum.optional(),
    alertRule: z.string().min(1).optional(),
    timeRange: timeRangeEnum.optional(),
    customTimeRange: z.string().min(1).optional(),
    apiVersion,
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
      name: "operations_list",
      description: "List all operations available through the Azure Alerts Management Resource Provider.",
      method: "GET",
      path: "/providers/Microsoft.AlertsManagement/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationsList> => client.operationsList(parsed)),
    },
    {
      name: "smart_groups_get_all",
      description:
        "List all smart groups within a subscription, filtered by resource, monitor service, severity, state or time range.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      operationId: "SmartGroups_GetAll",
      inputSchema: smartGroupsGetAllSchema,
      handler: (input) =>
        run(smartGroupsGetAllSchema, input, async (parsed): Promise<SmartGroupsList> => client.smartGroupsGetAll(parsed)),
    },
    {
      name: "smart_groups_get_by_id",
      description: "Get information related to a specific smart group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      operationId: "SmartGroups_GetById",
      inputSchema: smartGroupIdSchema,
      handler: (input) =>
        run(smartGroupIdSchema, input, async (parsed): Promise<SmartGroup> => client.smartGroupsGetById(parsed)),
    },
    {
      name: "smart_groups_change_state",
      description: "Change the state of a smart group (New, Acknowledged or Closed).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
      operationId: "SmartGroups_ChangeState",
      inputSchema: smartGroupsChangeStateSchema,
      handler: (input) =>
        run(smartGroupsChangeStateSchema, input, async (parsed): Promise<SmartGroup> =>
          client.smartGroupsChangeState(parsed)
        ),
    },
    {
      name: "smart_groups_get_history",
      description: "Get the history of a smart group, capturing every state change (New/Acknowledged/Closed).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      operationId: "SmartGroups_GetHistory",
      inputSchema: smartGroupIdSchema,
      handler: (input) =>
        run(smartGroupIdSchema, input, async (parsed): Promise<SmartGroupModification> =>
          client.smartGroupsGetHistory(parsed)
        ),
    },
    {
      name: "alerts_get_all",
      description:
        "List all existing alerts for a scope, filtered by time range, severity, state, monitor service and more.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts",
      operationId: "Alerts_GetAll",
      inputSchema: alertsGetAllSchema,
      handler: (input) =>
        run(alertsGetAllSchema, input, async (parsed): Promise<AlertsList> => client.alertsGetAll(parsed)),
    },
    {
      name: "alerts_get_by_id",
      description: "Get information related to a specific alert.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      operationId: "Alerts_GetById",
      inputSchema: alertIdSchema,
      handler: (input) => run(alertIdSchema, input, async (parsed): Promise<Alert> => client.alertsGetById(parsed)),
    },
    {
      name: "alerts_change_state",
      description: "Change the state of an alert (New, Acknowledged or Closed).",
      method: "POST",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      operationId: "Alerts_ChangeState",
      inputSchema: alertsChangeStateSchema,
      handler: (input) =>
        run(alertsChangeStateSchema, input, async (parsed): Promise<Alert> => client.alertsChangeState(parsed)),
    },
    {
      name: "alerts_get_history",
      description:
        "Get the history of an alert, capturing monitor condition changes (Fired/Resolved) and alert state changes.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      operationId: "Alerts_GetHistory",
      inputSchema: alertIdSchema,
      handler: (input) =>
        run(alertIdSchema, input, async (parsed): Promise<AlertModification> => client.alertsGetHistory(parsed)),
    },
    {
      name: "alerts_get_summary",
      description: "Get a summarized count of alerts grouped by parameters such as severity or alert state for a scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.AlertsManagement/alertsSummary",
      operationId: "Alerts_GetSummary",
      inputSchema: alertsGetSummarySchema,
      handler: (input) =>
        run(alertsGetSummarySchema, input, async (parsed): Promise<AlertsSummary> => client.alertsGetSummary(parsed)),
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
