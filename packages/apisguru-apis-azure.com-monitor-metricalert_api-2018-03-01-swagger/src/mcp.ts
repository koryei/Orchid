import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type MetricAlertResource,
  type MetricAlertResourceCollection,
  type MetricAlertResourcePatch,
  type MetricAlertStatusCollection,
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

/** Semantic MCP server exposing every operation of the Metric Alerts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-metricalert_api-2018-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ALERTS = "/subscriptions/{subscriptionId}/providers/Microsoft.Insights/metricAlerts";
const GROUP_ALERTS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/metricAlerts";
const ALERT_PATH = `${GROUP_ALERTS}/{ruleName}`;
const ALERT_STATUS_PATH = `${ALERT_PATH}/status`;
const ALERT_STATUS_BY_NAME_PATH = `${ALERT_STATUS_PATH}/{statusName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure subscription Id.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the resource group.");

const ruleNameSchema = z
  .string()
  .min(1)
  .max(260)
  .regex(/^[0-9a-zA-Z._()-]+$/)
  .describe("The name of the rule.");

const statusNameSchema = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[0-9a-zA-Z._=+/-]+$/)
  .describe("The name of the status.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-03-01).");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const metricAlertActionSchema = z
  .object({
    actionGroupId: z.string().optional().describe("the id of the action group to use."),
    webhookProperties: z.record(z.string()).optional().describe("The custom properties of a webhook object."),
  })
  .strict();

const metricDimensionSchema = z
  .object({
    name: z.string().describe("Name of the dimension."),
    operator: z.string().describe("the dimension operator. Only 'Include' and 'Exclude' are supported"),
    values: z.array(z.string()).describe("list of dimension values."),
  })
  .strict();

const criterionBaseShape = {
  name: z.string().describe("Name of the criteria."),
  metricName: z.string().describe("Name of the metric."),
  metricNamespace: z.string().optional().describe("Namespace of the metric."),
  timeAggregation: z.enum(["Average", "Minimum", "Maximum", "Total"]).describe("the criteria time aggregation types."),
  dimensions: z.array(metricDimensionSchema).optional().describe("List of dimension conditions."),
};

const staticCriterionSchema = z
  .object({
    criterionType: z.literal("StaticThresholdCriterion"),
    ...criterionBaseShape,
    operator: z
      .enum(["Equals", "NotEquals", "GreaterThan", "GreaterThanOrEqual", "LessThan", "LessThanOrEqual"])
      .describe("the criteria operator."),
    threshold: z.number().describe("the criteria threshold value that activates the alert."),
  })
  .strict();

const dynamicCriterionSchema = z
  .object({
    criterionType: z.literal("DynamicThresholdCriterion"),
    ...criterionBaseShape,
    operator: z.enum(["GreaterThan", "LessThan", "GreaterOrLessThan"]).describe("the criteria operator."),
    alertSensitivity: z.enum(["Low", "Medium", "High"]).describe("The extent of deviation required to trigger an alert."),
    failingPeriods: z
      .object({
        numberOfEvaluationPeriods: z.number().describe("The number of aggregated lookback points."),
        minFailingPeriodsToAlert: z.number().describe("The number of violations to trigger an alert."),
      })
      .strict(),
    ignoreDataBefore: z
      .string()
      .optional()
      .describe("ISO8601 date from which to start learning the metric historical data."),
  })
  .strict();

const criterionSchema = z.union([staticCriterionSchema, dynamicCriterionSchema]);

const criteriaSchema = z
  .object({
    "odata.type": z.enum([
      "Microsoft.Azure.Monitor.SingleResourceMultipleMetricCriteria",
      "Microsoft.Azure.Monitor.MultipleResourceMultipleMetricCriteria",
    ]),
    allOf: z.array(criterionSchema).optional().describe("the list of metric criteria for this 'all of' operation."),
  })
  .strict();

const metricAlertPropertiesSchema = z
  .object({
    enabled: z.boolean().describe("the flag that indicates whether the metric alert is enabled."),
    description: z.string().describe("the description of the metric alert included in the alert email."),
    severity: z.number().int().min(0).max(4).describe("Alert severity {0, 1, 2, 3, 4}"),
    evaluationFrequency: z.string().min(1).describe("how often the metric alert is evaluated (ISO 8601 duration)."),
    windowSize: z.string().min(1).describe("the period of time used to monitor alert activity (ISO 8601 duration)."),
    criteria: criteriaSchema,
    scopes: z.array(z.string().min(1)).optional().describe("the list of resource id's this alert is scoped to."),
    actions: z.array(metricAlertActionSchema).optional().describe("the array of actions performed for the alert."),
    autoMitigate: z.boolean().optional().describe("whether the alert should be auto resolved."),
    targetResourceRegion: z.string().optional().describe("the region of the target resource(s)."),
    targetResourceType: z.string().optional().describe("the resource type of the target resource(s)."),
  })
  .strict();

const metricAlertResourceSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().describe("Resource location"),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: metricAlertPropertiesSchema,
  })
  .strict();

const metricAlertResourcePatchSchema = z
  .object({
    properties: metricAlertPropertiesSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const groupListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const rulePatchSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
    body: metricAlertResourcePatchSchema,
  })
  .strict();

const rulePutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
    body: metricAlertResourceSchema,
  })
  .strict();

const statusByNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ruleName: ruleNameSchema,
    statusName: statusNameSchema,
    apiVersion: apiVersionSchema,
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

interface RuleKey {
  subscriptionId: string;
  resourceGroupName: string;
  ruleName: string;
}

function ruleParams(parsed: RuleKey): RuleKey {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    ruleName: parsed.ruleName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_metric_alerts_by_subscription",
      description: "Retrieve alert rule definitions in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_ALERTS,
      operationId: "MetricAlerts_ListBySubscription",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<MetricAlertResourceCollection> =>
          client.listMetricAlertsBySubscription(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_metric_alerts_by_resource_group",
      description: "Retrieve alert rule definitions in a resource group.",
      method: "GET",
      path: GROUP_ALERTS,
      operationId: "MetricAlerts_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, async (parsed): Promise<MetricAlertResourceCollection> =>
          client.listMetricAlertsByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "delete_metric_alert",
      description: "Delete an alert rule definition.",
      method: "DELETE",
      path: ALERT_PATH,
      operationId: "MetricAlerts_Delete",
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(ruleKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteMetricAlert(ruleParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "get_metric_alert",
      description: "Retrieve an alert rule definition.",
      method: "GET",
      path: ALERT_PATH,
      operationId: "MetricAlerts_Get",
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(ruleKeySchema, input, async (parsed): Promise<MetricAlertResource> =>
          client.getMetricAlert(ruleParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "update_metric_alert",
      description: "Update a metric alert definition.",
      method: "PATCH",
      path: ALERT_PATH,
      operationId: "MetricAlerts_Update",
      inputSchema: rulePatchSchema,
      handler: (input) =>
        run(rulePatchSchema, input, async (parsed): Promise<MetricAlertResource> =>
          client.updateMetricAlert(ruleParams(parsed), parsed.body as MetricAlertResourcePatch, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "create_or_update_metric_alert",
      description: "Create or update a metric alert definition.",
      method: "PUT",
      path: ALERT_PATH,
      operationId: "MetricAlerts_CreateOrUpdate",
      inputSchema: rulePutSchema,
      handler: (input) =>
        run(rulePutSchema, input, async (parsed): Promise<MetricAlertResource> =>
          client.createOrUpdateMetricAlert(ruleParams(parsed), parsed.body as MetricAlertResource, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_metric_alert_status",
      description: "Retrieve an alert rule status.",
      method: "GET",
      path: ALERT_STATUS_PATH,
      operationId: "MetricAlertsStatus_List",
      inputSchema: ruleKeySchema,
      handler: (input) =>
        run(ruleKeySchema, input, async (parsed): Promise<MetricAlertStatusCollection> =>
          client.listMetricAlertStatus(ruleParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_metric_alert_status_by_name",
      description: "Retrieve an alert rule status by status name.",
      method: "GET",
      path: ALERT_STATUS_BY_NAME_PATH,
      operationId: "MetricAlertsStatus_ListByName",
      inputSchema: statusByNameSchema,
      handler: (input) =>
        run(statusByNameSchema, input, async (parsed): Promise<MetricAlertStatusCollection> =>
          client.listMetricAlertStatusByName(
            { ...ruleParams(parsed), statusName: parsed.statusName },
            { apiVersion: parsed.apiVersion }
          )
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
