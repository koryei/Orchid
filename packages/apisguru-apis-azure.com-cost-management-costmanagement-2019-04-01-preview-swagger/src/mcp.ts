import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BudgetModel,
  type BudgetsListResult,
  type ClientOptions,
  type OperationListResult,
  type View,
  type ViewListResult,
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

/** Semantic MCP server exposing every operation of Azure Cost Management. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Recursive filter expression accepted by report and budget payloads. */
export interface FilterInput {
  and?: FilterInput[];
  dimension?: ComparisonInput;
  not?: FilterInput;
  or?: FilterInput[];
  tag?: ComparisonInput;
}

/** Comparison expression accepted by report and budget filters. */
export interface ComparisonInput {
  name: string;
  operator: "In" | "Contains";
  values: string[];
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2019-04-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const TENANT_OPERATIONS_PATH = "/providers/Microsoft.CostManagement/operations";
const TENANT_VIEWS_PATH = "/providers/Microsoft.CostManagement/views";
const TENANT_VIEW_PATH = "/providers/Microsoft.CostManagement/views/{viewName}";
const SCOPE_BUDGETS_PATH = "/{scope}/providers/Microsoft.CostManagement/budgets";
const SCOPE_BUDGET_PATH = "/{scope}/providers/Microsoft.CostManagement/budgets/{budgetName}";
const SCOPE_VIEWS_PATH = "/{scope}/providers/Microsoft.CostManagement/views";
const SCOPE_VIEW_PATH = "/{scope}/providers/Microsoft.CostManagement/views/{viewName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-04-01-preview");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the cost management operation, e.g. subscriptions/{subscriptionId} or " +
      "subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}"
  );

const viewNameSchema = z.string().min(1).describe("View name");

const budgetNameSchema = z.string().min(1).describe("Budget name");

const comparisonSchema: z.ZodType<ComparisonInput> = z.object({
  name: z.string(),
  operator: z.enum(["In", "Contains"]),
  values: z.array(z.string()).min(1),
});

const filterSchema: z.ZodType<FilterInput> = z.lazy(() =>
  z.object({
    and: z.array(filterSchema).min(2).optional(),
    dimension: comparisonSchema.optional(),
    not: filterSchema.optional(),
    or: z.array(filterSchema).min(2).optional(),
    tag: comparisonSchema.optional(),
  })
);

const reportConfigDefinitionSchema = z.object({
  dataset: z
    .object({
      aggregation: z
        .record(z.object({ function: z.enum(["Sum"]).optional(), name: z.string().optional() }))
        .optional(),
      configuration: z.object({ columns: z.array(z.string()).optional() }).optional(),
      filter: filterSchema.optional(),
      granularity: z.enum(["Daily", "Monthly"]).optional(),
      grouping: z
        .array(z.object({ name: z.string(), type: z.enum(["Tag", "Dimension"]) }))
        .max(2)
        .optional(),
      sorting: z
        .array(z.object({ direction: z.enum(["Ascending", "Descending"]).optional(), name: z.string() }))
        .optional(),
    })
    .optional(),
  timePeriod: z.object({ from: z.string(), to: z.string() }).optional(),
  timeframe: z.enum(["WeekToDate", "MonthToDate", "YearToDate", "Custom"]),
  type: z.enum(["Usage"]),
});

const viewSchema = z.object({
  eTag: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z
    .object({
      accumulated: z.enum(["true", "false"]).optional(),
      chart: z.enum(["Area", "Line", "StackedColumn", "GroupedColumn", "Table"]).optional(),
      createdOn: z.string().optional(),
      displayName: z.string().optional(),
      kpis: z
        .array(
          z.object({
            enabled: z.boolean().optional(),
            id: z.string().optional(),
            type: z.enum(["Forecast", "Budget"]).optional(),
          })
        )
        .optional(),
      metric: z.enum(["ActualCost", "AmortizedCost", "AHUB"]).optional(),
      modifiedOn: z.string().optional(),
      pivots: z
        .array(z.object({ name: z.string().optional(), type: z.enum(["Dimension", "TagKey"]).optional() }))
        .optional(),
      query: reportConfigDefinitionSchema.optional(),
      scope: z.string().optional(),
    })
    .optional(),
});

const budgetSchema = z.object({
  eTag: z.string().optional(),
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: z
    .object({
      amount: z.number(),
      category: z.enum(["Cost", "Usage"]),
      currentSpend: z.object({ amount: z.number().optional(), unit: z.string().optional() }).optional(),
      filter: filterSchema.optional(),
      notifications: z
        .record(
          z.object({
            contactEmails: z.array(z.string()).min(1),
            contactGroups: z.array(z.string()).optional(),
            contactRoles: z.array(z.string()).optional(),
            enabled: z.boolean(),
            operator: z.enum(["EqualTo", "GreaterThan", "GreaterThanOrEqualTo"]),
            threshold: z.number(),
          })
        )
        .optional(),
      timeGrain: z.enum(["Monthly", "Quarterly", "Annually"]),
      timePeriod: z.object({ endDate: z.string().optional(), startDate: z.string() }),
    })
    .optional(),
});

const listSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const viewParamsSchema = z.object({ viewName: viewNameSchema, apiVersion: apiVersionSchema }).strict();

const viewBodyParamsSchema = z
  .object({ viewName: viewNameSchema, body: viewSchema, apiVersion: apiVersionSchema })
  .strict();

const scopeParamsSchema = z.object({ scope: scopeSchema, apiVersion: apiVersionSchema }).strict();

const budgetParamsSchema = z
  .object({ scope: scopeSchema, budgetName: budgetNameSchema, apiVersion: apiVersionSchema })
  .strict();

const budgetBodyParamsSchema = z
  .object({
    scope: scopeSchema,
    budgetName: budgetNameSchema,
    body: budgetSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scopeViewParamsSchema = z
  .object({ scope: scopeSchema, viewName: viewNameSchema, apiVersion: apiVersionSchema })
  .strict();

const scopeViewBodyParamsSchema = z
  .object({ scope: scopeSchema, viewName: viewNameSchema, body: viewSchema, apiVersion: apiVersionSchema })
  .strict();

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
      name: "operations_list",
      description: `Lists all of the available cost management REST API operations from GET ${TENANT_OPERATIONS_PATH}.`,
      method: "GET",
      path: TENANT_OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "views_list",
      description: `Lists all views by tenant and object from GET ${TENANT_VIEWS_PATH}.`,
      method: "GET",
      path: TENANT_VIEWS_PATH,
      operationId: "Views_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ViewListResult> =>
          client.viewsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "views_get",
      description: `Gets the view by view name from GET ${TENANT_VIEW_PATH}.`,
      method: "GET",
      path: TENANT_VIEW_PATH,
      operationId: "Views_Get",
      inputSchema: viewParamsSchema,
      handler: (input) =>
        run(viewParamsSchema, input, async (parsed): Promise<View> =>
          client.viewsGet({ viewName: parsed.viewName, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "views_create_or_update",
      description: `Creates or updates a view from PUT ${TENANT_VIEW_PATH}. Update requires the latest eTag.`,
      method: "PUT",
      path: TENANT_VIEW_PATH,
      operationId: "Views_CreateOrUpdate",
      inputSchema: viewBodyParamsSchema,
      handler: (input) =>
        run(viewBodyParamsSchema, input, async (parsed): Promise<View> =>
          client.viewsCreateOrUpdate({
            viewName: parsed.viewName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "views_delete",
      description: `Deletes a view from DELETE ${TENANT_VIEW_PATH}.`,
      method: "DELETE",
      path: TENANT_VIEW_PATH,
      operationId: "Views_Delete",
      inputSchema: viewParamsSchema,
      handler: (input) =>
        run(viewParamsSchema, input, async (parsed): Promise<void> =>
          client.viewsDelete({ viewName: parsed.viewName, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "budgets_list",
      description: `Lists all budgets for the defined scope from GET ${SCOPE_BUDGETS_PATH}.`,
      method: "GET",
      path: SCOPE_BUDGETS_PATH,
      operationId: "Budgets_List",
      inputSchema: scopeParamsSchema,
      handler: (input) =>
        run(scopeParamsSchema, input, async (parsed): Promise<BudgetsListResult> =>
          client.budgetsList({ scope: parsed.scope, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "budget_get",
      description: `Gets the budget for the scope by budget name from GET ${SCOPE_BUDGET_PATH}.`,
      method: "GET",
      path: SCOPE_BUDGET_PATH,
      operationId: "Budget_Get",
      inputSchema: budgetParamsSchema,
      handler: (input) =>
        run(budgetParamsSchema, input, async (parsed): Promise<BudgetModel> =>
          client.budgetGet({
            scope: parsed.scope,
            budgetName: parsed.budgetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budget_create_or_update",
      description: `Creates or updates a budget from PUT ${SCOPE_BUDGET_PATH}. Update requires the latest eTag.`,
      method: "PUT",
      path: SCOPE_BUDGET_PATH,
      operationId: "Budget_CreateOrUpdate",
      inputSchema: budgetBodyParamsSchema,
      handler: (input) =>
        run(budgetBodyParamsSchema, input, async (parsed): Promise<BudgetModel> =>
          client.budgetCreateOrUpdate({
            scope: parsed.scope,
            budgetName: parsed.budgetName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "budget_delete",
      description: `Deletes a budget from DELETE ${SCOPE_BUDGET_PATH}.`,
      method: "DELETE",
      path: SCOPE_BUDGET_PATH,
      operationId: "Budget_Delete",
      inputSchema: budgetParamsSchema,
      handler: (input) =>
        run(budgetParamsSchema, input, async (parsed): Promise<void> =>
          client.budgetDelete({
            scope: parsed.scope,
            budgetName: parsed.budgetName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "views_list_by_scope",
      description: `Lists all views at the given scope from GET ${SCOPE_VIEWS_PATH}.`,
      method: "GET",
      path: SCOPE_VIEWS_PATH,
      operationId: "Views_ListByScope",
      inputSchema: scopeParamsSchema,
      handler: (input) =>
        run(scopeParamsSchema, input, async (parsed): Promise<ViewListResult> =>
          client.viewsListByScope({ scope: parsed.scope, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "views_get_by_scope",
      description: `Gets the view for the defined scope by view name from GET ${SCOPE_VIEW_PATH}.`,
      method: "GET",
      path: SCOPE_VIEW_PATH,
      operationId: "Views_GetByScope",
      inputSchema: scopeViewParamsSchema,
      handler: (input) =>
        run(scopeViewParamsSchema, input, async (parsed): Promise<View> =>
          client.viewsGetByScope({
            scope: parsed.scope,
            viewName: parsed.viewName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "views_create_or_update_by_scope",
      description: `Creates or updates a view at a scope from PUT ${SCOPE_VIEW_PATH}. Update requires the latest eTag.`,
      method: "PUT",
      path: SCOPE_VIEW_PATH,
      operationId: "Views_CreateOrUpdateByScope",
      inputSchema: scopeViewBodyParamsSchema,
      handler: (input) =>
        run(scopeViewBodyParamsSchema, input, async (parsed): Promise<View> =>
          client.viewsCreateOrUpdateByScope({
            scope: parsed.scope,
            viewName: parsed.viewName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "views_delete_by_scope",
      description: `Deletes a view at a scope from DELETE ${SCOPE_VIEW_PATH}.`,
      method: "DELETE",
      path: SCOPE_VIEW_PATH,
      operationId: "Views_DeleteByScope",
      inputSchema: scopeViewParamsSchema,
      handler: (input) =>
        run(scopeViewParamsSchema, input, async (parsed): Promise<void> =>
          client.viewsDeleteByScope({
            scope: parsed.scope,
            viewName: parsed.viewName,
            apiVersion: parsed.apiVersion,
          })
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
