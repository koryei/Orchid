import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AlertRuleResource,
  type AlertRuleResourceCollection,
  type AlertRuleResourcePatch,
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

/** Semantic MCP server exposing every operation of the Alert Rules API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-alertrules_api-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/providers/microsoft.insights/alertrules";
const GROUP_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/microsoft.insights/alertrules";
const RULE_PATH = `${GROUP_COLLECTION_PATH}/{ruleName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-03-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The Azure subscription Id");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const ruleNameSchema = z.string().min(1).describe("The name of the rule");

const odataTypeSchema = z
  .string()
  .min(1)
  .describe("Discriminator of the model, e.g. Microsoft.Azure.Management.Insights.Models.RuleMetricDataSource");

const conditionOperatorSchema = z
  .enum(["GreaterThan", "GreaterThanOrEqual", "LessThan", "LessThanOrEqual"])
  .describe("Operators allowed in the rule condition");

const timeAggregationSchema = z
  .enum(["Average", "Minimum", "Maximum", "Total", "Last"])
  .describe("Aggregation operators allowed in a rule");

const ruleDataSourceSchema = z
  .object({
    "odata.type": odataTypeSchema,
    resourceUri: z.string().optional().describe("The resource identifier of the resource the rule monitors"),
    metricName: z.string().optional().describe("The name of the metric that defines what the rule monitors"),
    claims: z
      .object({ emailAddress: z.string().optional() })
      .optional()
      .describe("The claims for a rule management event data source"),
    eventName: z.string().optional(),
    eventSource: z.string().optional(),
    level: z.string().optional(),
    operationName: z.string().optional(),
    resourceGroupName: z.string().optional(),
    resourceProviderName: z.string().optional(),
    status: z.string().optional(),
    subStatus: z.string().optional(),
  })
  .describe("The resource from which the rule collects its data");

const ruleConditionSchema = z
  .object({
    "odata.type": odataTypeSchema.describe("The type of the rule condition"),
    dataSource: ruleDataSourceSchema.optional(),
    operator: conditionOperatorSchema.optional(),
    threshold: z.number().optional().describe("The threshold value that activates the alert"),
    timeAggregation: timeAggregationSchema.optional(),
    windowSize: z
      .string()
      .optional()
      .describe("ISO 8601 duration used to monitor alert activity (5 minutes to 1 day)"),
    failedLocationCount: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("The number of locations that must fail to activate the alert"),
    aggregation: z
      .object({
        operator: conditionOperatorSchema.optional(),
        threshold: z.number().optional(),
        windowSize: z.string().optional(),
      })
      .optional()
      .describe("How the collected data is combined over time"),
  })
  .describe("The condition that results in the alert rule being activated");

const ruleActionSchema = z
  .object({
    "odata.type": odataTypeSchema.describe("The type of the action"),
    customEmails: z.array(z.string()).optional(),
    sendToServiceOwners: z.boolean().optional(),
    properties: z.record(z.string()).optional(),
    serviceUri: z.string().optional(),
  })
  .describe("An action performed when the alert rule becomes active or resolved");

const alertRuleSchema = z
  .object({
    actions: z.array(ruleActionSchema).optional(),
    condition: ruleConditionSchema,
    description: z.string().optional(),
    isEnabled: z.boolean().describe("Whether the alert rule is enabled"),
    lastUpdatedTime: z.string().optional(),
    name: z.string().min(1).describe("The name of the alert rule"),
  })
  .describe("An alert rule");

const alertRuleResourceSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: alertRuleSchema,
  })
  .describe("The alert rule resource");

const alertRuleResourcePatchSchema = z
  .object({
    properties: alertRuleSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .describe("The alert rule object for patch operations");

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

const ruleParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ruleName: ruleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = ruleParamsSchema.extend({
  body: alertRuleResourceSchema,
});

const updateSchema = ruleParamsSchema.extend({
  body: alertRuleResourcePatchSchema,
});

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "alert_rules_list_by_subscription",
      description: `Lists the alert rules within a subscription from GET ${SUBSCRIPTION_COLLECTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_COLLECTION_PATH,
      operationId: "AlertRules_ListBySubscription",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(
          subscriptionListSchema,
          input,
          async (parsed): Promise<AlertRuleResourceCollection> =>
            client.alertRulesListBySubscription({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "alert_rules_list_by_resource_group",
      description: `Lists the alert rules within a resource group from GET ${GROUP_COLLECTION_PATH}.`,
      method: "GET",
      path: GROUP_COLLECTION_PATH,
      operationId: "AlertRules_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(
          groupListSchema,
          input,
          async (parsed): Promise<AlertRuleResourceCollection> =>
            client.alertRulesListByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "alert_rules_get",
      description: `Gets an alert rule from GET ${RULE_PATH}.`,
      method: "GET",
      path: RULE_PATH,
      operationId: "AlertRules_Get",
      inputSchema: ruleParamsSchema,
      handler: (input) =>
        run(
          ruleParamsSchema,
          input,
          async (parsed): Promise<AlertRuleResource> =>
            client.alertRulesGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ruleName: parsed.ruleName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "alert_rules_create_or_update",
      description: `Creates or updates an alert rule via PUT ${RULE_PATH}.`,
      method: "PUT",
      path: RULE_PATH,
      operationId: "AlertRules_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<AlertRuleResource> =>
            client.alertRulesCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                ruleName: parsed.ruleName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "alert_rules_update",
      description: `Updates an existing alert rule via PATCH ${RULE_PATH}.`,
      method: "PATCH",
      path: RULE_PATH,
      operationId: "AlertRules_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<AlertRuleResource> =>
            client.alertRulesUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                ruleName: parsed.ruleName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "alert_rules_delete",
      description: `Deletes an alert rule via DELETE ${RULE_PATH}.`,
      method: "DELETE",
      path: RULE_PATH,
      operationId: "AlertRules_Delete",
      inputSchema: ruleParamsSchema,
      handler: (input) =>
        run(ruleParamsSchema, input, async (parsed): Promise<undefined> => {
          await client.alertRulesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            ruleName: parsed.ruleName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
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

export type { ClientOptions };
