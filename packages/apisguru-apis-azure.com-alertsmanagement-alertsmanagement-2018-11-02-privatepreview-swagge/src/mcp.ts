/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure Alerts
 * Management Service Resource Provider.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link AlertsManagementClient}.
 */
import { z } from "zod";
import { AlertsManagementClient } from "./client";
import type { Json, JsonObject, QueryParams } from "./client";

/** A single MCP tool exposing one alerts-management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AlertsManagementClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AlertsManagementClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: AlertsManagementClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._:-]+$/, "subscription id must not contain slashes or percent escapes")
  .describe("Azure subscription identifier");

const resourceGroup = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._():-]+$/, "resource group must not contain slashes or percent escapes")
  .describe("Resource group name where the resource is created");

const actionRuleName = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9._():-]+$/, "action rule name must not contain slashes or percent escapes")
  .describe("Action rule name");

const alertId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9._:-]+$/, "alert id must not contain slashes or percent escapes")
  .describe("Unique ID of an alert object");

const smartGroupId = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[A-Za-z0-9._:-]+$/, "smart group id must not contain slashes or percent escapes")
  .describe("Smart group identifier");

const alertState = z.enum(["New", "Acknowledged", "Closed"]).describe("Alert state discriminator");

const severity = z.enum(["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"]).describe("Alert severity, Sev0 being the highest");

const monitorCondition = z.enum(["Fired", "Resolved"]).describe("State of the alert at the monitor service");

const monitorService = z
  .enum([
    "Platform",
    "Application Insights",
    "Log Analytics",
    "Zabbix",
    "SCOM",
    "Nagios",
    "Infrastructure Insights",
    "ActivityLog Administrative",
    "ActivityLog Security",
    "ActivityLog Recommendation",
    "ActivityLog Policy",
    "ActivityLog Autoscale",
    "ServiceHealth",
    "SmartDetector",
  ])
  .describe("Monitor service which produced the alert");

const timeRange = z.enum(["1h", "1d", "7d", "30d"]).describe("Time range filter");

const sortOrder = z.enum(["asc", "desc"]).describe("Sort direction");

const apiVersion = z
  .enum(["2018-11-02-privatepreview", "2018-05-05"])
  .optional()
  .describe("Explicit api-version override; defaults to 2018-11-02-privatepreview");

const pageCount = z.number().int().positive().optional().describe("Number of items per page");

const jsonValue: z.ZodType<Json> = z.lazy(() =>
  z.union([z.null(), z.boolean(), z.number(), z.string(), z.array(jsonValue), z.record(z.string(), jsonValue)])
);

const jsonObject: z.ZodType<JsonObject> = z.record(z.string(), jsonValue);

const commonFilters = {
  targetResource: z.string().optional().describe("Filter by target resource"),
  targetResourceGroup: z.string().optional().describe("Filter by target resource group name"),
  targetResourceType: z.string().optional().describe("Filter by target resource type"),
  severity: severity.optional(),
  monitorService: monitorService.optional(),
  apiVersion,
};

/** Input keys that are path parameters, the body, or the api-version, never query filters. */
const NON_QUERY_KEYS = new Set([
  "apiVersion",
  "subscriptionId",
  "resourceGroup",
  "actionRuleName",
  "alertId",
  "smartGroupId",
  "newState",
  "body",
]);

/**
 * Projects validated tool input onto the HTTP query string: drops path
 * parameters and the body, forwards scalar filters, and always pins
 * `api-version`.
 */
function toQuery(input: object): QueryParams {
  const query: QueryParams = {};
  for (const [key, value] of Object.entries(input)) {
    if (NON_QUERY_KEYS.has(key) || value === undefined) {
      continue;
    }
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  if ("apiVersion" in input) {
    const version = (input as { apiVersion?: string }).apiVersion;
    if (version !== undefined) {
      query["api-version"] = version;
    }
  }
  return query;
}

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "operations_list",
    description: "Lists all operations available through the Azure Alerts Management resource provider.",
    method: "GET",
    path: "/providers/Microsoft.AlertsManagement/operations",
    inputSchema: z.object({ apiVersion }).strict(),
    handler: (input, client) => client.listOperations(toQuery(input)),
  }),
  defineTool({
    name: "action_rules_get_all_subscription",
    description: "Lists every action rule of a subscription, optionally filtered by target scope and severity.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/actionRules",
    inputSchema: z.object({ subscriptionId, ...commonFilters }).strict(),
    handler: (input, client) => client.listActionRulesForSubscription(input.subscriptionId, toQuery(input)),
  }),
  defineTool({
    name: "action_rules_get_all_resource_group",
    description: "Lists the action rules created in a given resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules",
    inputSchema: z.object({ subscriptionId, resourceGroup, ...commonFilters }).strict(),
    handler: (input, client) => client.listActionRulesForResourceGroup(input.subscriptionId, input.resourceGroup, toQuery(input)),
  }),
  defineTool({
    name: "action_rules_get_by_name",
    description: "Fetches a specific action rule by name.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    inputSchema: z.object({ subscriptionId, resourceGroup, actionRuleName, apiVersion }).strict(),
    handler: (input, client) => client.getActionRule(input.subscriptionId, input.resourceGroup, input.actionRuleName, toQuery(input)),
  }),
  defineTool({
    name: "action_rules_create_update",
    description: "Creates or replaces an action rule with the supplied ARM payload.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    inputSchema: z.object({ subscriptionId, resourceGroup, actionRuleName, body: jsonObject, apiVersion }).strict(),
    handler: (input, client) =>
      client.createOrUpdateActionRule(input.subscriptionId, input.resourceGroup, input.actionRuleName, input.body, toQuery(input)),
  }),
  defineTool({
    name: "action_rules_patch",
    description: "Updates the enabled flag and/or tags of an existing action rule.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    inputSchema: z.object({ subscriptionId, resourceGroup, actionRuleName, body: jsonObject, apiVersion }).strict(),
    handler: (input, client) =>
      client.patchActionRule(input.subscriptionId, input.resourceGroup, input.actionRuleName, input.body, toQuery(input)),
  }),
  defineTool({
    name: "action_rules_delete",
    description: "Deletes an action rule by name.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AlertsManagement/actionRules/{actionRuleName}",
    inputSchema: z.object({ subscriptionId, resourceGroup, actionRuleName, apiVersion }).strict(),
    handler: (input, client) => client.deleteActionRule(input.subscriptionId, input.resourceGroup, input.actionRuleName, toQuery(input)),
  }),
  defineTool({
    name: "alerts_get_all",
    description: "Lists existing alerts, selectable by time range, resource, severity, state and monitor service.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts",
    inputSchema: z
      .object({
        subscriptionId,
        ...commonFilters,
        monitorCondition: monitorCondition.optional(),
        alertState: alertState.optional(),
        smartGroupId: z.string().optional().describe("Filter by smart group id"),
        includePayload: z.boolean().optional().describe("Include the payload field content"),
        pageCount,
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
          .optional()
          .describe("Field used to sort the query results"),
        sortOrder: sortOrder.optional(),
        timeRange: timeRange.optional(),
      })
      .strict(),
    handler: (input, client) => client.listAlerts(input.subscriptionId, toQuery(input)),
  }),
  defineTool({
    name: "alerts_get_by_id",
    description: "Returns the alert matching the given alert id.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}",
    inputSchema: z.object({ subscriptionId, alertId, apiVersion }).strict(),
    handler: (input, client) => client.getAlert(input.subscriptionId, input.alertId, toQuery(input)),
  }),
  defineTool({
    name: "alerts_change_state",
    description: "Changes the state (New, Acknowledged, Closed) of a single alert.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/changestate",
    inputSchema: z.object({ subscriptionId, alertId, newState: alertState, apiVersion }).strict(),
    handler: (input, client) => client.changeAlertState(input.subscriptionId, input.alertId, input.newState, toQuery(input)),
  }),
  defineTool({
    name: "alerts_get_history",
    description: "Returns the modification history of a single alert.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alerts/{alertId}/history",
    inputSchema: z.object({ subscriptionId, alertId, apiVersion }).strict(),
    handler: (input, client) => client.getAlertHistory(input.subscriptionId, input.alertId, toQuery(input)),
  }),
  defineTool({
    name: "alerts_get_summary",
    description: "Summarizes alerts by severity, state and monitor service for a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/alertsSummary",
    inputSchema: z
      .object({
        subscriptionId,
        targetResourceGroup: commonFilters.targetResourceGroup,
        timeRange: timeRange.optional(),
        apiVersion,
      })
      .strict(),
    handler: (input, client) => client.getAlertsSummary(input.subscriptionId, toQuery(input)),
  }),
  defineTool({
    name: "smart_groups_get_all",
    description: "Lists all smart groups within the subscription, optionally filtered and sorted.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups",
    inputSchema: z
      .object({
        subscriptionId,
        ...commonFilters,
        monitorCondition: monitorCondition.optional(),
        smartGroupState: alertState.optional(),
        timeRange: timeRange.optional(),
        pageCount,
        sortBy: z
          .enum(["alertsCount", "state", "severity", "startDateTime", "lastModifiedDateTime"])
          .optional()
          .describe("Field used to sort the query results"),
        sortOrder: sortOrder.optional(),
      })
      .strict(),
    handler: (input, client) => client.listSmartGroups(input.subscriptionId, toQuery(input)),
  }),
  defineTool({
    name: "smart_groups_get_by_id",
    description: "Returns the smart group matching the given smart group id.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}",
    inputSchema: z.object({ subscriptionId, smartGroupId, apiVersion }).strict(),
    handler: (input, client) => client.getSmartGroup(input.subscriptionId, input.smartGroupId, toQuery(input)),
  }),
  defineTool({
    name: "smart_groups_change_state",
    description: "Resolves or acknowledges a smart group together with every alert it aggregates.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/changeState",
    inputSchema: z.object({ subscriptionId, smartGroupId, newState: alertState, apiVersion }).strict(),
    handler: (input, client) => client.changeSmartGroupState(input.subscriptionId, input.smartGroupId, input.newState, toQuery(input)),
  }),
  defineTool({
    name: "smart_groups_get_history",
    description: "Returns the modification history of a smart group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement/smartGroups/{smartGroupId}/history",
    inputSchema: z.object({ subscriptionId, smartGroupId, apiVersion }).strict(),
    handler: (input, client) => client.getSmartGroupHistory(input.subscriptionId, input.smartGroupId, toQuery(input)),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AlertsManagementClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
