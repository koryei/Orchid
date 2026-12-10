import { z } from "zod";
import {
  AlertsManagementClient,
  ApiError,
  type ActionRule,
  type ActionRulesList,
  type AlertsList,
  type AlertsMetaData,
  type AlertsSummary,
  type Alert,
  type AlertModification,
  type OperationsList,
  type PatchObject,
  type SmartGroup,
  type SmartGroupsList,
  type SmartGroupModification,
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

/** Semantic MCP server exposing every operation of the Alerts Management provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-alertsmanagement-alertsmanagement-2019-05-05-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.AlertsManagement";
const RG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AlertsManagement";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("Resource group name where the resource is created.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-05-05-preview).");

const actionRuleNameSchema = z.string().min(1).describe("Name of the action rule.");

const alertStateSchema = z
  .enum(["New", "Acknowledged", "Closed"])
  .describe("Alert or smart group state, which can be modified by the user.");

const severitySchema = z.enum(["Sev0", "Sev1", "Sev2", "Sev3", "Sev4"]).describe("Filter by severity.");

const monitorServiceSchema = z
  .enum([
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
  ])
  .describe("Filter by monitor service which generates the alert instance.");

const monitorConditionSchema = z.enum(["Fired", "Resolved"]).describe("Filter by monitor condition.");

const timeRangeSchema = z.enum(["1h", "1d", "7d", "30d"]).describe("Filter by time range.");

const sortOrderSchema = z.enum(["asc", "desc"]).describe("Sort order of the query results.");

const operatorSchema = z.enum(["Equals", "NotEquals", "Contains", "DoesNotContain"]);

const conditionSchema = z
  .object({ operator: operatorSchema.optional(), values: z.array(z.string()).optional() })
  .strict();

const actionRulesFilterShape = {
  targetResourceGroup: z.string().optional().describe("Filter by target resource group name."),
  targetResourceType: z.string().optional().describe("Filter by target resource type."),
  targetResource: z.string().optional().describe("Filter by target resource (full ARM ID)."),
  severity: severitySchema.optional(),
  monitorService: monitorServiceSchema.optional(),
  impactedScope: z.string().optional().describe("Filter by impacted scope ARM id."),
  description: z.string().optional().describe("Filter by alert rule description."),
  alertRuleId: z.string().optional().describe("Filter by alert rule id."),
  actionGroup: z.string().optional().describe("Filter by action group configured as part of action rule."),
  name: z.string().optional().describe("Filter by action rule name."),
};

const alertsFilterShape = {
  targetResource: z.string().optional().describe("Filter by target resource (full ARM ID)."),
  targetResourceType: z.string().optional().describe("Filter by target resource type."),
  targetResourceGroup: z.string().optional().describe("Filter by target resource group name."),
  monitorService: monitorServiceSchema.optional(),
  monitorCondition: monitorConditionSchema.optional(),
  severity: severitySchema.optional(),
  alertState: alertStateSchema.optional(),
  alertRule: z.string().optional().describe("Filter by specific alert rule."),
  smartGroupId: z.string().optional().describe("Filter the alerts list by the Smart Group Id."),
  includeContext: z.boolean().optional().describe("Include context specific to the monitor service."),
  includeEgressConfig: z.boolean().optional().describe("Include egress config used for portal display."),
  pageCount: z.number().int().min(1).max(250).optional().describe("Number of alerts returned per page."),
  sortBy: z.string().optional().describe("Sort the query results by input field."),
  sortOrder: sortOrderSchema.optional(),
  select: z.string().optional().describe("Comma separated projection of essentials fields."),
  timeRange: timeRangeSchema.optional(),
  customTimeRange: z.string().optional().describe("Custom time range as <start-time>/<end-time> in ISO-8601."),
};

const smartGroupsFilterShape = {
  targetResource: z.string().optional().describe("Filter by target resource (full ARM ID)."),
  targetResourceGroup: z.string().optional().describe("Filter by target resource group name."),
  targetResourceType: z.string().optional().describe("Filter by target resource type."),
  monitorService: monitorServiceSchema.optional(),
  monitorCondition: monitorConditionSchema.optional(),
  severity: severitySchema.optional(),
  smartGroupState: alertStateSchema.optional(),
  timeRange: timeRangeSchema.optional(),
  pageCount: z.number().int().min(1).optional().describe("Number of smart groups returned per page."),
  sortBy: z.string().optional().describe("Sort the query results by input field."),
  sortOrder: sortOrderSchema.optional(),
};

const actionRuleBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        status: z.enum(["Enabled", "Disabled"]).optional(),
        description: z.string().optional(),
        type: z.enum(["Suppression", "ActionGroup", "Diagnostics"]).optional(),
        actionGroupId: z.string().optional(),
        scope: z
          .object({
            scopeType: z.enum(["ResourceGroup", "Resource"]).optional(),
            values: z.array(z.string()).optional(),
          })
          .strict()
          .optional(),
        conditions: z
          .object({
            alertContext: conditionSchema.optional(),
            alertRuleId: conditionSchema.optional(),
            description: conditionSchema.optional(),
            monitorCondition: conditionSchema.optional(),
            monitorService: conditionSchema.optional(),
            severity: conditionSchema.optional(),
            targetResourceType: conditionSchema.optional(),
          })
          .strict()
          .optional(),
        suppressionConfig: z
          .object({
            recurrenceType: z.enum(["Always", "Once", "Daily", "Weekly", "Monthly"]).optional(),
            schedule: z
              .object({
                endDate: z.string().optional(),
                endTime: z.string().optional(),
                recurrenceValues: z.array(z.number().int()).optional(),
                startDate: z.string().optional(),
                startTime: z.string().optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const patchObjectSchema = z
  .object({
    properties: z.object({ status: z.enum(["Enabled", "Disabled"]).optional() }).strict().optional(),
    tags: z.record(z.unknown()).optional(),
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
  execute: (parsed: z.output<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const detail = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const metaDataSchema = z
  .object({
    identifier: z.enum(["MonitorServiceList"]).describe("Identification of the information to be retrieved."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const emptySchema = z.object({ apiVersion: apiVersionSchema }).strict();

const alertPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    alertId: z.string().min(1).describe("Unique ID of an alert instance."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const smartGroupPathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    smartGroupId: z.string().min(1).describe("Smart group unique id."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const actionRulePathSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    actionRuleName: actionRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const alertsSummarySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    groupby: z
      .string()
      .min(1)
      .describe("Comma separated fields to group by (maximum 2). Example: severity,alertState"),
    includeSmartGroupsCount: z.boolean().optional().describe("Include count of the SmartGroups in the summary."),
    targetResource: z.string().optional(),
    targetResourceType: z.string().optional(),
    targetResourceGroup: z.string().optional(),
    monitorService: monitorServiceSchema.optional(),
    monitorCondition: monitorConditionSchema.optional(),
    severity: severitySchema.optional(),
    alertState: alertStateSchema.optional(),
    alertRule: z.string().optional(),
    timeRange: timeRangeSchema.optional(),
    customTimeRange: z.string().optional(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const changeStateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    entityId: z.string().min(1).describe("Unique ID of the alert or smart group instance."),
    newState: alertStateSchema.describe("New state of the entity."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const historySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    entityId: z.string().min(1).describe("Unique ID of the alert or smart group instance."),
    apiVersion: apiVersionSchema,
  })
  .strict();

/** Build a subscription-scoped tool schema from a filter shape. */
function subscriptionSchema<Shape extends z.ZodRawShape>(shape: Shape) {
  return z.object({ subscriptionId: subscriptionIdSchema, ...shape, apiVersion: apiVersionSchema }).strict();
}

const actionRulesSubscriptionSchema = subscriptionSchema(actionRulesFilterShape);
const alertsSubscriptionSchema = subscriptionSchema(alertsFilterShape);
const smartGroupsSubscriptionSchema = subscriptionSchema(smartGroupsFilterShape);

const actionRulesResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ...actionRulesFilterShape,
    apiVersion: apiVersionSchema,
  })
  .strict();

const actionRuleUpdateSchema = actionRulePathSchema
  .merge(z.object({ body: patchObjectSchema }))
  .strict();

const actionRuleCreateSchema = actionRulePathSchema
  .merge(z.object({ body: actionRuleBodySchema }))
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AlertsManagementClient): readonly McpTool[] {
  return [
    {
      name: "alerts_meta_data",
      description: "List alerts meta data information based on the value of the identifier parameter.",
      method: "GET",
      path: "/providers/Microsoft.AlertsManagement/alertsMetaData",
      operationId: "Alerts_MetaData",
      inputSchema: metaDataSchema,
      handler: (input) =>
        run(metaDataSchema, input, (parsed): Promise<AlertsMetaData> =>
          client.alertsMetaData(parsed.identifier, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_list",
      description: "List all operations available through the Azure Alerts Management Resource Provider.",
      method: "GET",
      path: "/providers/Microsoft.AlertsManagement/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, (parsed): Promise<OperationsList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "action_rules_list_by_subscription",
      description: "List all action rules of the subscription with the given input filters.",
      method: "GET",
      path: `${SUB_BASE}/actionRules`,
      operationId: "ActionRules_ListBySubscription",
      inputSchema: actionRulesSubscriptionSchema,
      handler: (input) =>
        run(actionRulesSubscriptionSchema, input, (parsed): Promise<ActionRulesList> => {
          const { subscriptionId, apiVersion, ...filters } = parsed;
          return client.actionRulesListBySubscription(subscriptionId, filters, { apiVersion });
        }),
    },
    {
      name: "alerts_get_all",
      description: "List all existing alerts, filtered and sorted by the supplied query parameters.",
      method: "GET",
      path: `${SUB_BASE}/alerts`,
      operationId: "Alerts_GetAll",
      inputSchema: alertsSubscriptionSchema,
      handler: (input) =>
        run(alertsSubscriptionSchema, input, (parsed): Promise<AlertsList> => {
          const { subscriptionId, apiVersion, ...filters } = parsed;
          return client.alertsGetAll(subscriptionId, filters, { apiVersion });
        }),
    },
    {
      name: "alerts_get_by_id",
      description: "Get information related to a specific alert.",
      method: "GET",
      path: `${SUB_BASE}/alerts/{alertId}`,
      operationId: "Alerts_GetById",
      inputSchema: alertPathSchema,
      handler: (input) =>
        run(alertPathSchema, input, (parsed): Promise<Alert> =>
          client.alertsGetById(
            { subscriptionId: parsed.subscriptionId, alertId: parsed.alertId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "alerts_change_state",
      description: "Change the state of an alert.",
      method: "POST",
      path: `${SUB_BASE}/alerts/{alertId}/changestate`,
      operationId: "Alerts_ChangeState",
      inputSchema: changeStateSchema,
      handler: (input) =>
        run(changeStateSchema, input, (parsed): Promise<Alert> =>
          client.alertsChangeState(
            { subscriptionId: parsed.subscriptionId, alertId: parsed.entityId },
            parsed.newState,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "alerts_get_history",
      description: "Get the history of an alert, capturing monitor condition and alert state changes.",
      method: "GET",
      path: `${SUB_BASE}/alerts/{alertId}/history`,
      operationId: "Alerts_GetHistory",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, (parsed): Promise<AlertModification> =>
          client.alertsGetHistory(
            { subscriptionId: parsed.subscriptionId, alertId: parsed.entityId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "alerts_get_summary",
      description: "Get a summarized count of alerts grouped by the requested parameters.",
      method: "GET",
      path: `${SUB_BASE}/alertsSummary`,
      operationId: "Alerts_GetSummary",
      inputSchema: alertsSummarySchema,
      handler: (input) =>
        run(alertsSummarySchema, input, (parsed): Promise<AlertsSummary> => {
          const { subscriptionId, apiVersion, ...filters } = parsed;
          return client.alertsGetSummary(subscriptionId, filters, { apiVersion });
        }),
    },
    {
      name: "smart_groups_get_all",
      description: "List all the Smart Groups within a specified subscription.",
      method: "GET",
      path: `${SUB_BASE}/smartGroups`,
      operationId: "SmartGroups_GetAll",
      inputSchema: smartGroupsSubscriptionSchema,
      handler: (input) =>
        run(smartGroupsSubscriptionSchema, input, (parsed): Promise<SmartGroupsList> => {
          const { subscriptionId, apiVersion, ...filters } = parsed;
          return client.smartGroupsGetAll(subscriptionId, filters, { apiVersion });
        }),
    },
    {
      name: "smart_groups_get_by_id",
      description: "Get information related to a specific Smart Group.",
      method: "GET",
      path: `${SUB_BASE}/smartGroups/{smartGroupId}`,
      operationId: "SmartGroups_GetById",
      inputSchema: smartGroupPathSchema,
      handler: (input) =>
        run(smartGroupPathSchema, input, (parsed): Promise<SmartGroup> =>
          client.smartGroupsGetById(
            { subscriptionId: parsed.subscriptionId, smartGroupId: parsed.smartGroupId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "smart_groups_change_state",
      description: "Change the state of a Smart Group.",
      method: "POST",
      path: `${SUB_BASE}/smartGroups/{smartGroupId}/changeState`,
      operationId: "SmartGroups_ChangeState",
      inputSchema: changeStateSchema,
      handler: (input) =>
        run(changeStateSchema, input, (parsed): Promise<SmartGroup> =>
          client.smartGroupsChangeState(
            { subscriptionId: parsed.subscriptionId, smartGroupId: parsed.entityId },
            parsed.newState,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "smart_groups_get_history",
      description: "Get the history of a smart group, capturing Smart Group state changes.",
      method: "GET",
      path: `${SUB_BASE}/smartGroups/{smartGroupId}/history`,
      operationId: "SmartGroups_GetHistory",
      inputSchema: historySchema,
      handler: (input) =>
        run(historySchema, input, (parsed): Promise<SmartGroupModification> =>
          client.smartGroupsGetHistory(
            { subscriptionId: parsed.subscriptionId, smartGroupId: parsed.entityId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "action_rules_list_by_resource_group",
      description: "List all action rules created in a given resource group with the given input filters.",
      method: "GET",
      path: `${RG_BASE}/actionRules`,
      operationId: "ActionRules_ListByResourceGroup",
      inputSchema: actionRulesResourceGroupSchema,
      handler: (input) =>
        run(actionRulesResourceGroupSchema, input, (parsed): Promise<ActionRulesList> => {
          const { subscriptionId, resourceGroupName, apiVersion, ...filters } = parsed;
          return client.actionRulesListByResourceGroup({ subscriptionId, resourceGroupName }, filters, {
            apiVersion,
          });
        }),
    },
    {
      name: "action_rules_delete",
      description: "Deletes a given action rule.",
      method: "DELETE",
      path: `${RG_BASE}/actionRules/{actionRuleName}`,
      operationId: "ActionRules_Delete",
      inputSchema: actionRulePathSchema,
      handler: (input) =>
        run(actionRulePathSchema, input, (parsed): Promise<boolean> =>
          client.actionRulesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              actionRuleName: parsed.actionRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "action_rules_get_by_name",
      description: "Get a specific action rule.",
      method: "GET",
      path: `${RG_BASE}/actionRules/{actionRuleName}`,
      operationId: "ActionRules_GetByName",
      inputSchema: actionRulePathSchema,
      handler: (input) =>
        run(actionRulePathSchema, input, (parsed): Promise<ActionRule> =>
          client.actionRulesGetByName(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              actionRuleName: parsed.actionRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "action_rules_update",
      description: "Update enabled flag and/or tags for the given action rule.",
      method: "PATCH",
      path: `${RG_BASE}/actionRules/{actionRuleName}`,
      operationId: "ActionRules_Update",
      inputSchema: actionRuleUpdateSchema,
      handler: (input) =>
        run(actionRuleUpdateSchema, input, (parsed): Promise<ActionRule> =>
          client.actionRulesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              actionRuleName: parsed.actionRuleName,
            },
            parsed.body as PatchObject,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "action_rules_create_update",
      description: "Creates or updates a specific action rule.",
      method: "PUT",
      path: `${RG_BASE}/actionRules/{actionRuleName}`,
      operationId: "ActionRules_CreateUpdate",
      inputSchema: actionRuleCreateSchema,
      handler: (input) =>
        run(actionRuleCreateSchema, input, (parsed): Promise<ActionRule> =>
          client.actionRulesCreateUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              actionRuleName: parsed.actionRuleName,
            },
            parsed.body as ActionRule,
            { apiVersion: parsed.apiVersion }
          )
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AlertsManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AlertsManagementClient());
