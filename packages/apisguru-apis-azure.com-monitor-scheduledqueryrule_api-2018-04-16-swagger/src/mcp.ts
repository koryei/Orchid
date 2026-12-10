import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type LogSearchRuleResource,
  type LogSearchRuleResourcePatch,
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

/** Semantic MCP server exposing every operation of the Scheduled Query Rules API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-monitor-scheduledqueryrule_api-2018-04-16-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z.string().min(1).optional().describe("Client API version override.");

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    filter: z.string().optional().describe("OData filter applied to the list operation."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    filter: z.string().optional().describe("OData filter applied to the list operation."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const ruleSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription id."),
    resourceGroupName: z.string().min(1).describe("The name of the resource group."),
    ruleName: z.string().min(1).describe("The name of the rule."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const enabledSchema = z.enum(["true", "false"]).describe("Whether the rule is enabled.");

const aznsActionSchema = z
  .object({
    actionGroup: z.array(z.string()).optional().describe("Azure Action Group references."),
    customWebhookPayload: z.string().optional(),
    emailSubject: z.string().optional(),
  })
  .strict();

const metricTriggerSchema = z
  .object({
    metricColumn: z.string().optional(),
    metricTriggerType: z.enum(["Consecutive", "Total"]).optional(),
    threshold: z.number().optional(),
    thresholdOperator: z.enum(["GreaterThan", "LessThan", "Equal"]).optional(),
  })
  .strict();

const triggerSchema = z
  .object({
    metricTrigger: metricTriggerSchema.optional(),
    threshold: z.number().describe("Result or count threshold that triggers the rule."),
    thresholdOperator: z.enum(["GreaterThan", "LessThan", "Equal"]),
  })
  .strict();

const alertingActionSchema = z
  .object({
    "odata.type": z.string().min(1),
    aznsAction: aznsActionSchema.optional(),
    severity: z.enum(["0", "1", "2", "3", "4"]),
    throttlingInMin: z.number().int().optional(),
    trigger: triggerSchema,
  })
  .strict();

const dimensionSchema = z
  .object({
    name: z.string().min(1),
    operator: z.enum(["Include"]),
    values: z.array(z.string()),
  })
  .strict();

const criteriaSchema = z
  .object({
    dimensions: z.array(dimensionSchema).optional(),
    metricName: z.string().min(1),
  })
  .strict();

const logToMetricActionSchema = z
  .object({
    "odata.type": z.string().min(1),
    criteria: z.array(criteriaSchema).min(1),
  })
  .strict();

const actionSchema = z.union([alertingActionSchema, logToMetricActionSchema]);

const sourceSchema = z
  .object({
    authorizedResources: z.array(z.string()).optional(),
    dataSourceId: z.string().min(1).describe("Resource uri the log search query runs over."),
    query: z.string().optional(),
    queryType: z.enum(["ResultCount"]).optional(),
  })
  .strict();

const scheduleSchema = z
  .object({
    frequencyInMinutes: z.number().int(),
    timeWindowInMinutes: z.number().int(),
  })
  .strict();

const logSearchRuleSchema = z
  .object({
    action: actionSchema,
    description: z.string().optional(),
    enabled: enabledSchema.optional(),
    lastUpdatedTime: z.string().optional(),
    provisioningState: z.enum(["Succeeded", "Deploying", "Canceled", "Failed"]).optional(),
    schedule: scheduleSchema.optional(),
    source: sourceSchema,
  })
  .strict();

const resourceSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const ruleResourceSchema = resourceSchema
  .extend({ properties: logSearchRuleSchema })
  .strict();

const rulePatchResourceSchema = z
  .object({
    properties: z.object({ enabled: enabledSchema.optional() }).strict().optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const createOrUpdateSchema = ruleSchema.extend({ body: ruleResourceSchema }).strict();
const updateSchema = ruleSchema.extend({ body: rulePatchResourceSchema }).strict();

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
      name: "scheduled_query_rules_list_by_subscription",
      description: "List the log search rules within a subscription.",
      ...endpoint("ScheduledQueryRules_ListBySubscription"),
      operationId: "ScheduledQueryRules_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.listBySubscription(
            { subscriptionId: parsed.subscriptionId, filter: parsed.filter },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "scheduled_query_rules_list_by_resource_group",
      description: "List the log search rules within a resource group.",
      ...endpoint("ScheduledQueryRules_ListByResourceGroup"),
      operationId: "ScheduledQueryRules_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed) =>
          client.listByResourceGroup(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              filter: parsed.filter,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "scheduled_query_rules_get",
      description: "Get a log search rule by name.",
      ...endpoint("ScheduledQueryRules_Get"),
      operationId: "ScheduledQueryRules_Get",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed) =>
          client.get(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ruleName: parsed.ruleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "scheduled_query_rules_create_or_update",
      description: "Create or update a log search rule.",
      ...endpoint("ScheduledQueryRules_CreateOrUpdate"),
      operationId: "ScheduledQueryRules_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed) =>
          client.createOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ruleName: parsed.ruleName,
              body: parsed.body as LogSearchRuleResource,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "scheduled_query_rules_update",
      description: "Update a log search rule.",
      ...endpoint("ScheduledQueryRules_Update"),
      operationId: "ScheduledQueryRules_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed) =>
          client.update(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ruleName: parsed.ruleName,
              body: parsed.body as LogSearchRuleResourcePatch,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "scheduled_query_rules_delete",
      description: "Delete a log search rule.",
      ...endpoint("ScheduledQueryRules_Delete"),
      operationId: "ScheduledQueryRules_Delete",
      inputSchema: ruleSchema,
      handler: (input) =>
        run(ruleSchema, input, async (parsed) => {
          await client.remove(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              ruleName: parsed.ruleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return { deleted: parsed.ruleName };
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

export type { ClientOptions, LogSearchRuleResource, LogSearchRuleResourcePatch };
