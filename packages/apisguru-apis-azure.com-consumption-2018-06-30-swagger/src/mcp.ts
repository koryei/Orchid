import { z } from "zod";
import { odata } from "@factory/core/kits/apisguru-apis-azure.com-consumption-2018-06-30-swagger/dispatch";
import {
  ApiError,
  ConsumptionClient,
  SDK_ENDPOINTS,
  fillPath,
  type EndpointSpec,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Azure Consumption API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-consumption-2018-06-30-swagger";
const SERVER_VERSION = "0.0.1";

/** Path parameters of the Consumption API, keyed by template placeholder. */
const PATH_PARAMS: Readonly<Record<string, z.ZodString>> = {
  subscriptionId: z.string().min(1).describe("Azure Subscription ID."),
  resourceGroupName: z.string().min(1).describe("Azure Resource Group Name."),
  billingAccountId: z.string().min(1).describe("BillingAccount ID."),
  billingPeriodName: z.string().min(1).describe("Billing Period Name, for example 201702."),
  departmentId: z.string().min(1).describe("Department ID."),
  enrollmentAccountId: z.string().min(1).describe("EnrollmentAccount ID."),
  managementGroupId: z.string().min(1).describe("Azure Management Group ID."),
  reservationOrderId: z.string().min(1).describe("Order Id of the reservation."),
  reservationId: z.string().min(1).describe("Id of the reservation."),
  budgetName: z.string().min(1).describe("Budget Name."),
};

const grainSchema = z.enum(["daily", "monthly"]).describe("Can be daily or monthly.");
const filterSchema = z
  .string()
  .optional()
  .describe("OData filter expression supported by the operation, using eq/lt/gt/le/ge and 'and'.");
const requiredFilterSchema = z
  .string()
  .min(1)
  .describe("OData filter expression, for example properties/usageDate ge '2017-10-01'.");
const listQueryShape = {
  apply: z.string().optional().describe("OData apply expression to aggregate by tags or (tags and properties/usageStart)."),
  expand: z.string().optional().describe("Expands properties/additionalProperties or properties/meterDetails when listing."),
  filter: filterSchema,
  skiptoken: z.string().optional().describe("Continuation token taken from a previous response nextLink."),
  top: z.number().int().min(1).max(1000).optional().describe("Limits the number of results to the most recent N entries."),
};

const costTagSchema = z
  .object({
    eTag: z.string().optional().describe("eTag of the resource."),
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({ costTags: z.array(z.object({ key: z.string().optional() }).strict()).optional() })
      .strict()
      .optional()
      .describe("The cost tag properties."),
  })
  .strict();

const budgetSchema = z
  .object({
    eTag: z.string().optional().describe("eTag of the resource."),
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: z
      .object({
        amount: z.number().optional().describe("The total amount of cost to track with the budget."),
        category: z.enum(["Cost", "Usage"]).optional().describe("Whether the budget tracks cost or usage."),
        currentSpend: z
          .object({ amount: z.number().optional(), unit: z.string().optional() })
          .strict()
          .optional()
          .describe("The current amount of cost being tracked."),
        filters: z
          .object({
            meters: z.array(z.string()).optional(),
            resourceGroups: z.array(z.string()).optional(),
            resources: z.array(z.string()).optional(),
            tags: z.record(z.array(z.string())).optional(),
          })
          .strict()
          .optional()
          .describe("Filters applied to the budget."),
        notifications: z
          .record(
            z
              .object({
                contactEmails: z.array(z.string()).min(1),
                contactGroups: z.array(z.string()).optional(),
                contactRoles: z.array(z.string()).optional(),
                enabled: z.boolean(),
                operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]),
                threshold: z.number(),
              })
              .strict()
          )
          .optional()
          .describe("Dictionary of notifications associated with the budget."),
        timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]).optional().describe("The time covered by a budget."),
        timePeriod: z
          .object({ endDate: z.string().optional(), startDate: z.string() })
          .strict()
          .optional()
          .describe("The start and end date for a budget."),
      })
      .strict()
      .optional()
      .describe("The properties of the budget."),
  })
  .strict();

/**
 * `[operationId, description, call shape]`.
 *
 * Shapes match the SDK route table: `0` path params only, `1` OData list query,
 * `2` budget body, `3` required `$filter`, `4` required `grain` plus optional
 * `$filter`, `5` delete, `6` cost tag body.
 */
type ToolRow = readonly [string, string, number];

const ROWS: readonly ToolRow[] = [
  ["Balances_GetForBillingPeriodByBillingAccount", "Gets the balances for a scope by billing period and billingAccountId.", 0],
  ["Marketplaces_ListForBillingPeriodByBillingAccount", "Lists the marketplaces for a scope by billing period and billingAccountId.", 1],
  ["UsageDetails_ListForBillingPeriodByBillingAccount", "Lists the usage details based on billingAccountId for a scope by billing period.", 1],
  ["Balances_GetByBillingAccount", "Gets the balances for a scope by billingAccountId.", 0],
  ["CostTags_Get", "Get cost tags for a billing account.", 0],
  ["CostTags_CreateOrUpdate", "The operation to create or update cost tags associated with a billing account.", 6],
  ["Marketplaces_ListByBillingAccount", "Lists the marketplaces for a scope by billingAccountId and current billing period.", 1],
  ["UsageDetails_ListByBillingAccount", "Lists the usage details by billingAccountId for a scope by current billing period.", 1],
  ["Marketplaces_ListForBillingPeriodByDepartment", "Lists the marketplaces for a scope by billing period and departmentId.", 1],
  ["UsageDetails_ListForBillingPeriodByDepartment", "Lists the usage details based on departmentId for a scope by billing period.", 1],
  ["Marketplaces_ListByDepartment", "Lists the marketplaces for a scope by departmentId and current billing period.", 1],
  ["UsageDetails_ListByDepartment", "Lists the usage details by departmentId for a scope by current billing period.", 1],
  ["Marketplaces_ListForBillingPeriodByEnrollmentAccount", "Lists the marketplaces for a scope by billing period and enrollmentAccountId.", 1],
  ["UsageDetails_ListForBillingPeriodByEnrollmentAccount", "Lists the usage details based on enrollmentAccountId for a scope by billing period.", 1],
  ["Marketplaces_ListByEnrollmentAccount", "Lists the marketplaces for a scope by enrollmentAccountId and current billing period.", 1],
  ["UsageDetails_ListByEnrollmentAccount", "Lists the usage details by enrollmentAccountId for a scope by current billing period.", 1],
  ["ReservationsDetails_ListByReservationOrder", "Lists the reservations details for provided date range.", 3],
  ["ReservationsSummaries_ListByReservationOrder", "Lists the reservations summaries for daily or monthly grain.", 4],
  ["ReservationsDetails_ListByReservationOrderAndReservation", "Lists the reservations details for provided date range by order and reservation.", 3],
  ["ReservationsSummaries_ListByReservationOrderAndReservation", "Lists the reservations summaries for daily or monthly grain by order and reservation.", 4],
  ["Operations_List", "Lists all of the available consumption REST API operations.", 0],
  ["Tags_Get", "Get all available tag keys for a billing account.", 0],
  ["AggregatedCost_GetForBillingPeriodByManagementGroup", "Provides the aggregate cost of a management group and all child management groups by billing period.", 0],
  ["UsageDetails_ListForBillingPeriodByManagementGroup", "Lists the usage detail records for all subscriptions of a management group by billing period.", 1],
  ["AggregatedCost_GetByManagementGroup", "Provides the aggregate cost of a management group and all child management groups.", 0],
  ["UsageDetails_ListByManagementGroup", "Lists the usage detail records for all subscriptions belonging to a management group.", 1],
  ["Marketplaces_ListByBillingPeriod", "Lists the marketplaces for a scope by billing period and subscriptionId.", 1],
  ["PriceSheet_GetByBillingPeriod", "Get the price sheet for a scope by subscriptionId and billing period.", 1],
  ["UsageDetails_ListByBillingPeriod", "Lists the usage details for a scope by billing period.", 1],
  ["Budgets_List", "Lists all budgets for a subscription.", 0],
  ["Budgets_Delete", "The operation to delete a budget.", 5],
  ["Budgets_Get", "Gets the budget for a subscription by budget name.", 0],
  ["Budgets_CreateOrUpdate", "The operation to create or update a budget.", 2],
  ["Forecasts_List", "Lists the forecast charges by subscriptionId.", 1],
  ["Marketplaces_List", "Lists the marketplaces for a scope by subscriptionId and current billing period.", 1],
  ["PriceSheet_Get", "Gets the price sheet for a scope by subscriptionId.", 1],
  ["ReservationRecommendations_List", "List of recommendations for purchasing reserved instances.", 1],
  ["UsageDetails_List", "Lists the usage details for a scope by current billing period.", 1],
  ["Budgets_ListByResourceGroupName", "Lists all budgets for a resource group under a subscription.", 0],
  ["Budgets_DeleteByResourceGroupName", "The operation to delete a budget in a resource group.", 5],
  ["Budgets_GetByResourceGroupName", "Gets the budget for a resource group under a subscription by budget name.", 0],
  ["Budgets_CreateOrUpdateByResourceGroupName", "The operation to create or update a budget in a resource group.", 2],
];

const ROWS_BY_OP = new Map<string, ToolRow>(ROWS.map((row) => [row[0], row]));

/** `{placeholder}` names of a path template, in declaration order. */
function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `Balances_GetByBillingAccount` becomes `balances_get_by_billing_account`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Strict Zod input schema generated from the path template and the call shape. */
function inputSchemaFor(path: string, shape: number): z.ZodObject<z.ZodRawShape> {
  const fields: z.ZodRawShape = {};
  for (const key of pathParamNames(path)) {
    fields[key] = PATH_PARAMS[key] ?? z.string().min(1).describe(key);
  }
  if (shape === 1) {
    Object.assign(fields, listQueryShape);
  } else if (shape === 2) {
    fields.body = budgetSchema.describe("Parameters supplied to the Create Budget operation.");
  } else if (shape === 6) {
    fields.body = costTagSchema.describe("Parameters supplied to the Create cost tags operation.");
  } else if (shape === 3) {
    fields.filter = requiredFilterSchema;
  } else if (shape === 4) {
    fields.grain = grainSchema;
    fields.filter = filterSchema;
  }
  return z.object(fields).strict();
}

/** Request init for one shape, mirroring the SDK route dispatch. */
function initFor(
  shape: number,
  parsed: Record<string, unknown>
): { query?: Record<string, QueryValue>; body?: unknown } {
  if (shape === 1) {
    return { query: odata(parsed) };
  }
  if (shape === 2 || shape === 6) {
    return { body: parsed.body };
  }
  if (shape === 3) {
    return { query: { "$filter": parsed.filter as QueryValue } };
  }
  if (shape === 4) {
    return { query: { grain: parsed.grain as QueryValue, "$filter": parsed.filter as QueryValue } };
  }
  return {};
}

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

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Bind one OpenAPI operation to a semantic, schema-validated MCP tool. */
function makeTool(client: ConsumptionClient, endpoint: EndpointSpec): McpTool {
  const row = ROWS_BY_OP.get(endpoint.operationId);
  if (row === undefined) {
    throw new Error(`No MCP row for operation: ${endpoint.operationId}`);
  }
  const [, description, shape] = row;
  const schema = inputSchemaFor(endpoint.path, shape);
  return {
    name: toolName(endpoint.operationId),
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const params: Record<string, string> = {};
        for (const key of pathParamNames(endpoint.path)) {
          params[key] = String(parsed[key]);
        }
        const result = await client.request(endpoint.method, fillPath(endpoint.path, params), initFor(shape, parsed));
        return shape === 5 ? null : result;
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConsumptionClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ConsumptionClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ConsumptionClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ConsumptionClient());
