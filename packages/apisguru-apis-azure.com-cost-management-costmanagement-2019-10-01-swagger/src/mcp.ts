import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DimensionsListResult,
  type Export,
  type ExportExecutionListResult,
  type ExportListResult,
  type OperationListResult,
  type QueryDefinition,
  type QueryResult,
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

/** Semantic MCP server exposing every operation of the Azure Cost Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cost-management-costmanagement-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "Resource scope, e.g. subscriptions/{subscriptionId}, subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}, providers/Microsoft.Billing/billingAccounts/{billingAccountId}"
  );

const exportNameSchema = z.string().min(1).describe("Export name, e.g. TestExport");

const operationsSchema = z.object({}).strict();

const dimensionsSchema = z
  .object({
    scope: scopeSchema,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("OData filter, e.g. properties/category eq 'resourceId'"),
    expand: z.string().min(1).optional().describe("Expand, e.g. properties/data"),
    skiptoken: z.string().min(1).optional().describe("Continuation token from a previous nextLink"),
    top: z.number().int().min(1).max(1000).optional().describe("Limit to the most recent N dimension data"),
  })
  .strict();

const exportListSchema = z.object({ scope: scopeSchema }).strict();

const exportGetSchema = z.object({ scope: scopeSchema, exportName: exportNameSchema }).strict();

const exportBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        definition: z
          .object({
            type: z.literal("Usage"),
            timeframe: z.enum([
              "WeekToDate",
              "MonthToDate",
              "YearToDate",
              "TheLastWeek",
              "TheLastMonth",
              "TheLastYear",
              "Custom",
            ]),
            dataset: z.record(z.unknown()).optional(),
            timePeriod: z.object({ from: z.string(), to: z.string() }).optional(),
          })
          .strict()
          .optional(),
        deliveryInfo: z
          .object({
            destination: z
              .object({
                container: z.string(),
                resourceId: z.string(),
                rootFolderPath: z.string().optional(),
              })
              .strict(),
          })
          .strict()
          .optional(),
        format: z.literal("Csv").optional(),
        schedule: z
          .object({
            recurrence: z.enum(["Daily", "Weekly", "Monthly", "Annually"]),
            recurrencePeriod: z.object({ from: z.string(), to: z.string().optional() }).strict().optional(),
            status: z.enum(["Active", "Inactive"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const exportCreateSchema = z
  .object({ scope: scopeSchema, exportName: exportNameSchema, body: exportBodySchema })
  .strict();

const exportDeleteSchema = z.object({ scope: scopeSchema, exportName: exportNameSchema }).strict();

const exportRunSchema = z.object({ scope: scopeSchema, exportName: exportNameSchema }).strict();

const exportHistorySchema = z.object({ scope: scopeSchema, exportName: exportNameSchema }).strict();

const queryColumnType = z.enum(["Tag", "Dimension"]);

const queryFilterSchema: z.ZodTypeAny = z.lazy(() =>
  z
    .object({
      and: z.array(queryFilterSchema).min(2).optional(),
      or: z.array(queryFilterSchema).min(2).optional(),
      not: queryFilterSchema.optional(),
      dimension: z
        .object({ name: z.string(), operator: z.literal("In"), values: z.array(z.string()).min(1) })
        .strict()
        .optional(),
      tag: z
        .object({ name: z.string(), operator: z.literal("In"), values: z.array(z.string()).min(1) })
        .strict()
        .optional(),
    })
    .strict()
);

const querySchema = z
  .object({
    scope: scopeSchema,
    body: z
      .object({
        type: z.literal("Usage"),
        timeframe: z.enum([
          "WeekToDate",
          "MonthToDate",
          "YearToDate",
          "TheLastWeek",
          "TheLastMonth",
          "TheLastYear",
          "Custom",
        ]),
        dataset: z
          .object({
            aggregation: z
              .record(
                z.object({ name: z.string(), function: z.literal("Sum") }).strict()
              )
              .optional(),
            configuration: z.object({ columns: z.array(z.string()).optional() }).strict().optional(),
            filter: queryFilterSchema.optional(),
            granularity: z.enum(["Daily", "Hourly"]).optional(),
            grouping: z
              .array(z.object({ type: queryColumnType, name: z.string() }).strict())
              .max(2)
              .optional(),
            sorting: z
              .array(
                z
                  .object({ name: z.string().optional(), querySortingDirection: z.enum(["Ascending", "Descending"]).optional() })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
        timePeriod: z.object({ from: z.string(), to: z.string() }).strict().optional(),
      })
      .strict(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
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
      description: "List all available Azure Cost Management REST API operations (GET /providers/Microsoft.CostManagement/operations).",
      method: "GET",
      path: "/providers/Microsoft.CostManagement/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "dimensions_list",
      description: "List cost dimensions (categories such as ResourceGroup or ResourceId) for a scope (GET /{scope}/providers/Microsoft.CostManagement/dimensions).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/dimensions",
      operationId: "Dimensions_List",
      inputSchema: dimensionsSchema,
      handler: (input) =>
        run(dimensionsSchema, input, async (parsed): Promise<DimensionsListResult> =>
          client.listDimensions(parsed.scope, {
            filter: parsed.filter,
            expand: parsed.expand,
            skiptoken: parsed.skiptoken,
            top: parsed.top,
          })
        ),
    },
    {
      name: "exports_list",
      description: "List all cost exports defined at a scope (GET /{scope}/providers/Microsoft.CostManagement/exports).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports",
      operationId: "Exports_List",
      inputSchema: exportListSchema,
      handler: (input) =>
        run(exportListSchema, input, async (parsed): Promise<ExportListResult> => client.listExports(parsed.scope)),
    },
    {
      name: "exports_get",
      description: "Get a single cost export by name at a scope (GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_Get",
      inputSchema: exportGetSchema,
      handler: (input) =>
        run(exportGetSchema, input, async (parsed): Promise<Export> =>
          client.getExport(parsed.scope, parsed.exportName)
        ),
    },
    {
      name: "exports_create_or_update",
      description: "Create or update a cost export at a scope (PUT /{scope}/providers/Microsoft.CostManagement/exports/{exportName}).",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_CreateOrUpdate",
      inputSchema: exportCreateSchema,
      handler: (input) =>
        run(exportCreateSchema, input, async (parsed): Promise<Export> =>
          client.createOrUpdateExport(parsed.scope, parsed.exportName, parsed.body as Export)
        ),
    },
    {
      name: "exports_delete",
      description: "Delete a cost export at a scope (DELETE /{scope}/providers/Microsoft.CostManagement/exports/{exportName}).",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}",
      operationId: "Exports_Delete",
      inputSchema: exportDeleteSchema,
      handler: (input) =>
        run(exportDeleteSchema, input, async (parsed): Promise<{ deleted: boolean }> => {
          await client.deleteExport(parsed.scope, parsed.exportName);
          return { deleted: true };
        }),
    },
    {
      name: "exports_execute",
      description: "Run a cost export immediately (POST /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run).",
      method: "POST",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/run",
      operationId: "Exports_Execute",
      inputSchema: exportRunSchema,
      handler: (input) =>
        run(exportRunSchema, input, async (parsed): Promise<{ executed: boolean }> => {
          await client.runExport(parsed.scope, parsed.exportName);
          return { executed: true };
        }),
    },
    {
      name: "exports_get_execution_history",
      description: "Get the execution history of a cost export (GET /{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory).",
      method: "GET",
      path: "/{scope}/providers/Microsoft.CostManagement/exports/{exportName}/runHistory",
      operationId: "Exports_GetExecutionHistory",
      inputSchema: exportHistorySchema,
      handler: (input) =>
        run(exportHistorySchema, input, async (parsed): Promise<ExportExecutionListResult> =>
          client.getExportExecutionHistory(parsed.scope, parsed.exportName)
        ),
    },
    {
      name: "query_usage",
      description: "Query cost and usage data for a scope with a QueryDefinition (POST /{scope}/providers/Microsoft.CostManagement/query).",
      method: "POST",
      path: "/{scope}/providers/Microsoft.CostManagement/query",
      operationId: "Query_Usage",
      inputSchema: querySchema,
      handler: (input) =>
        run(querySchema, input, async (parsed): Promise<QueryResult> =>
          client.queryUsage(parsed.scope, parsed.body as QueryDefinition)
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
