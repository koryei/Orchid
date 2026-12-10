import { z } from "zod";
import {
  ApiError,
  PlanClient,
  type MetricDefinitionList,
  type MetricList,
  type Plan,
  type PlanList,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Azure Stack Plan API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-plan-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The resource group the resource is located under.");
const planNameSchema = z.string().min(1).describe("Name of the plan.");

const planPropertiesSchema = z
  .object({
    description: z.string().optional().describe("Description of the plan."),
    displayName: z.string().optional().describe("Display name."),
    externalReferenceId: z.string().optional().describe("External reference identifier."),
    name: z.string().optional().describe("Name of the plan."),
    quotaIds: z.array(z.string()).optional().describe("Quota identifiers under the plan."),
    skuIds: z.array(z.string()).optional().describe("SKU identifiers."),
    subscriptionCount: z.number().int().optional().describe("Subscription count."),
  })
  .strict();

const planSchema: z.ZodType<Plan> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("Location of the resource."),
    name: z.string().optional().describe("Name of the resource."),
    properties: planPropertiesSchema.optional().describe("Properties of a plan."),
    tags: z.record(z.string()).optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of resource."),
  })
  .strict();

const subscriptionOnlySchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const planKeySchema = resourceGroupScopeSchema
  .extend({ plan: planNameSchema })
  .strict();

const planCreateSchema = planKeySchema
  .extend({ body: planSchema.describe("New plan.") })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const PLANS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Subscriptions.Admin/plans";
const PLAN_PATH = `${PLANS_PATH}/{plan}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PlanClient): readonly McpTool[] {
  return [
    {
      name: "plans_list_all",
      description: "List all plans across all subscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/plans",
      operationId: "Plans_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<PlanList> =>
          client.listAllPlans(parsed.subscriptionId)
        ),
    },
    {
      name: "plans_list",
      description: "Get the list of plans under a resource group.",
      method: "GET",
      path: PLANS_PATH,
      operationId: "Plans_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<PlanList> =>
          client.listPlans(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "plans_delete",
      description: "Delete the specified plan.",
      method: "DELETE",
      path: PLAN_PATH,
      operationId: "Plans_Delete",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(planKeySchema, input, async (parsed): Promise<null> => {
          await client.deletePlan(parsed.subscriptionId, parsed.resourceGroupName, parsed.plan);
          return null;
        }),
    },
    {
      name: "plans_get",
      description: "Get the specified plan.",
      method: "GET",
      path: PLAN_PATH,
      operationId: "Plans_Get",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(planKeySchema, input, async (parsed): Promise<Plan> =>
          client.getPlan(parsed.subscriptionId, parsed.resourceGroupName, parsed.plan)
        ),
    },
    {
      name: "plans_create_or_update",
      description: "Create or update the plan.",
      method: "PUT",
      path: PLAN_PATH,
      operationId: "Plans_CreateOrUpdate",
      inputSchema: planCreateSchema,
      handler: (input) =>
        run(planCreateSchema, input, async (parsed): Promise<Plan> =>
          client.createOrUpdatePlan(parsed.subscriptionId, parsed.resourceGroupName, parsed.plan, parsed.body)
        ),
    },
    {
      name: "plans_list_metric_definitions",
      description: "Get the metric definitions of the specified plan.",
      method: "GET",
      path: `${PLAN_PATH}/metricDefinitions`,
      operationId: "Plans_ListMetricDefinitions",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(planKeySchema, input, async (parsed): Promise<MetricDefinitionList> =>
          client.listMetricDefinitions(parsed.subscriptionId, parsed.resourceGroupName, parsed.plan)
        ),
    },
    {
      name: "plans_list_metrics",
      description: "Get the metrics of the specified plan.",
      method: "GET",
      path: `${PLAN_PATH}/metrics`,
      operationId: "Plans_ListMetrics",
      inputSchema: planKeySchema,
      handler: (input) =>
        run(planKeySchema, input, async (parsed): Promise<MetricList> =>
          client.listMetrics(parsed.subscriptionId, parsed.resourceGroupName, parsed.plan)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PlanClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PlanClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PlanClient());
