import { z } from "zod";
import {
  ApiError,
  OrchidClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2018-05-05-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-05-05-preview");
const alertId = z.string().min(1).describe("Unique ID of an alert object");
const smartGroupId = z.string().min(1).describe("Unique ID of a smart group");
const newState = z
  .enum(["New", "Acknowledged", "Closed"])
  .describe("Target state applied to the alert or smart group");
const timeRange = z.enum(["1h", "1d", "7d", "30d"]).optional().describe("Filter by time range");
const severity = z.enum(["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"]).optional().describe("Filter by severity");
const monitorCondition = z.enum(["Fired", "Resolved"]).optional().describe("Filter by monitor condition");
const sortOrder = z.enum(["asc", "desc"]).optional().describe("Sort direction of the results");
const targetResourceGroup = z.string().min(1).optional().describe("Filter by target resource group name");

const operationsListSchema = z.object({ apiVersion }).strict();

const alertsGetAllSchema = z
  .object({
    subscriptionId,
    targetResource: z.string().min(1).optional().describe("Filter by target resource"),
    targetResourceGroup,
    targetResourceType: z.string().min(1).optional().describe("Filter by target resource type"),
    monitorService: z.string().min(1).optional().describe("Filter by monitor service"),
    monitorCondition,
    severity,
    alertState: z.enum(["New", "Acknowledged", "Closed"]).optional().describe("Filter by alert state"),
    smartGroupId: z.string().min(1).optional().describe("Filter by smart group id"),
    includePayload: z.boolean().optional().describe("Include payload field content"),
    pageCount: z.number().int().positive().optional().describe("Number of items per page"),
    sortBy: z.string().min(1).optional().describe("Sort the query results by input field"),
    sortOrder,
    timeRange,
    apiVersion,
  })
  .strict();

const alertsGetByIdSchema = z.object({ subscriptionId, alertId, apiVersion }).strict();

const alertsChangeStateSchema = z.object({ subscriptionId, alertId, newState, apiVersion }).strict();

const alertsGetHistorySchema = z.object({ subscriptionId, alertId, apiVersion }).strict();

const alertsGetSummarySchema = z
  .object({ subscriptionId, targetResourceGroup, timeRange, apiVersion })
  .strict();

const smartGroupsGetAllSchema = z
  .object({
    subscriptionId,
    targetResource: z.string().min(1).optional().describe("Filter by target resource"),
    targetResourceGroup,
    targetResourceType: z.string().min(1).optional().describe("Filter by target resource type"),
    monitorService: z.string().min(1).optional().describe("Filter by monitor service"),
    monitorCondition,
    severity,
    smartGroupState: z.enum(["New", "Acknowledged", "Closed"]).optional().describe("Filter by smart group state"),
    timeRange,
    pageCount: z.number().int().positive().optional().describe("Number of items per page"),
    sortBy: z.string().min(1).optional().describe("Sort the query results by input field"),
    sortOrder,
    apiVersion,
  })
  .strict();

const smartGroupsGetByIdSchema = z.object({ subscriptionId, smartGroupId, apiVersion }).strict();

const smartGroupsChangeStateSchema = z.object({ subscriptionId, smartGroupId, newState, apiVersion }).strict();

const smartGroupsGetHistorySchema = z.object({ subscriptionId, smartGroupId, apiVersion }).strict();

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
      description:
        "List all operations available through the Azure Alerts Management resource provider (GET /providers/Microsoft.AlertsManagement/operations).",
      method: "GET",
      path: "/providers/Microsoft.AlertsManagement/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationsList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "alerts_get_all",
      description:
        "List every existing alert in a subscription, optionally filtered by target resource, monitor service, severity, state, smart group, time range and paging/sorting options (GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts",
      operationId: "Alerts_GetAll",
      inputSchema: alertsGetAllSchema,
      handler: (input) =>
        run(alertsGetAllSchema, input, async (parsed): Promise<AlertsList> => client.alertsGetAll(parsed)),
    },
    {
      name: "alerts_get_by_id",
      description:
        "Get information related to a specific alert by its unique id (GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
      operationId: "Alerts_GetById",
      inputSchema: alertsGetByIdSchema,
      handler: (input) =>
        run(alertsGetByIdSchema, input, async (parsed): Promise<Alert> => client.alertsGetById(parsed)),
    },
    {
      name: "alerts_change_state",
      description:
        "Change the state of an alert to New, Acknowledged or Closed (POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
      operationId: "Alerts_ChangeState",
      inputSchema: alertsChangeStateSchema,
      handler: (input) =>
        run(alertsChangeStateSchema, input, async (parsed): Promise<Alert> => client.alertsChangeState(parsed)),
    },
    {
      name: "alerts_get_history",
      description:
        "Get the modification history of an alert (GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
      operationId: "Alerts_GetHistory",
      inputSchema: alertsGetHistorySchema,
      handler: (input) =>
        run(alertsGetHistorySchema, input, async (parsed): Promise<AlertModification> =>
          client.alertsGetHistory(parsed)
        ),
    },
    {
      name: "alerts_get_summary",
      description:
        "Summarize alerts with counts per severity, state and monitor condition for a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary",
      operationId: "Alerts_GetSummary",
      inputSchema: alertsGetSummarySchema,
      handler: (input) =>
        run(alertsGetSummarySchema, input, async (parsed): Promise<AlertsSummary> => client.alertsGetSummary(parsed)),
    },
    {
      name: "smart_groups_get_all",
      description:
        "List all smart groups within a subscription with optional filters for resource, monitor service, severity, state, time range, paging and sorting (GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
      operationId: "SmartGroups_GetAll",
      inputSchema: smartGroupsGetAllSchema,
      handler: (input) =>
        run(smartGroupsGetAllSchema, input, async (parsed): Promise<SmartGroupsList> =>
          client.smartGroupsGetAll(parsed)
        ),
    },
    {
      name: "smart_groups_get_by_id",
      description:
        "Get details of a smart group by its unique id (GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
      operationId: "SmartGroups_GetById",
      inputSchema: smartGroupsGetByIdSchema,
      handler: (input) =>
        run(smartGroupsGetByIdSchema, input, async (parsed): Promise<SmartGroup> => client.smartGroupsGetById(parsed)),
    },
    {
      name: "smart_groups_change_state",
      description:
        "Change the state of a smart group; resolving a smart group resolves all alerts inside it (POST /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState).",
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
      description:
        "Get the modification history of a smart group (GET /subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
      operationId: "SmartGroups_GetHistory",
      inputSchema: smartGroupsGetHistorySchema,
      handler: (input) =>
        run(smartGroupsGetHistorySchema, input, async (parsed): Promise<SmartGroupModification> =>
          client.smartGroupsGetHistory(parsed)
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
