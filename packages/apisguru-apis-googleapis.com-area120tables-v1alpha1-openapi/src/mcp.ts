import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BatchCreateRowsResponse,
  type BatchUpdateRowsResponse,
  type Empty,
  type ListRowsResponse,
  type ListTablesResponse,
  type ListWorkspacesResponse,
  type Row,
  type Workspace,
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

/** Semantic MCP server exposing every operation of the Area 120 Tables API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-area120tables-v1alpha1-openapi";
const SERVER_VERSION = "v1alpha1";

const viewSchema = z
  .enum(["VIEW_UNSPECIFIED", "COLUMN_ID_VIEW"])
  .optional()
  .describe("Column key to use for values in the row. Defaults to the user entered name.");

const xgafvSchema = z.enum(["1", "2"]).optional().describe("V1 error format.");
const accessTokenSchema = z.string().min(1).optional().describe("OAuth access token.");
const altSchema = z.enum(["json", "media", "proto"]).optional().describe("Data format for the response.");
const callbackSchema = z.string().min(1).optional().describe("JSON-P callback name.");
const fieldsSchema = z.string().min(1).optional().describe("Selector for fields to include in a partial response.");
const keySchema = z.string().min(1).optional().describe("API key identifying the project.");
const oauthTokenSchema = z.string().min(1).optional().describe("OAuth 2.0 token for the current user.");
const prettyPrintSchema = z.boolean().optional().describe("Return the response with indentation and line breaks.");
const quotaUserSchema = z.string().max(40).optional().describe("Quota bucket; arbitrary string up to 40 characters.");
const uploadProtocolSchema = z.string().min(1).optional().describe("Upload protocol for media requests.");
const uploadTypeSchema = z.string().min(1).optional().describe("Legacy upload protocol for media requests.");

const systemShape = {
  xgafv: xgafvSchema,
  accessToken: accessTokenSchema,
  alt: altSchema,
  callback: callbackSchema,
  fields: fieldsSchema,
  key: keySchema,
  oauthToken: oauthTokenSchema,
  prettyPrint: prettyPrintSchema,
  quotaUser: quotaUserSchema,
  uploadProtocol: uploadProtocolSchema,
  uploadType: uploadTypeSchema,
};

const nameSchema = z
  .string()
  .min(3)
  .max(512)
  .describe("Resource name, e.g. tables/{table}/rows/{row} or workspaces/{workspace}");

const parentSchema = z.string().min(3).max(256).describe("Parent table resource name: tables/{table}");

const rowValuesSchema = z
  .record(z.unknown())
  .optional()
  .describe("Map of column key (user entered name or column id) to cell value.");

const rowSchema = z
  .object({
    name: z.string().optional().describe("Resource name of the row: tables/{table}/rows/{row}."),
    createTime: z.string().optional().describe("Output only. Time when the row was created."),
    updateTime: z.string().optional().describe("Output only. Time when the row was last updated."),
    values: rowValuesSchema,
  })
  .strict()
  .describe("A single row in a table.");

const createRowRequestSchema = z
  .object({
    parent: parentSchema.optional(),
    row: rowSchema.optional(),
    view: viewSchema,
  })
  .strict()
  .describe("Request message for TablesService.CreateRow.");

const updateRowRequestSchema = z
  .object({
    row: rowSchema.optional(),
    updateMask: z.string().optional().describe("The list of fields to update (google-fieldmask)."),
    view: viewSchema,
  })
  .strict()
  .describe("Request message for TablesService.UpdateRow.");

const listTablesInputSchema = z
  .object({
    ...systemShape,
    orderBy: z.string().optional().describe("Sorting order for the list of tables on createTime/updateTime."),
    pageSize: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Maximum number of tables to return; the service caps this at 100."),
    pageToken: z.string().optional().describe("Page token from a previous ListTables call."),
  })
  .strict();

const listWorkspacesInputSchema = z
  .object({
    ...systemShape,
    pageSize: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Maximum number of workspaces to return; the service caps this at 25."),
    pageToken: z.string().optional().describe("Page token from a previous ListWorkspaces call."),
  })
  .strict();

const nameOnlyInputSchema = z
  .object({
    ...systemShape,
    name: nameSchema,
  })
  .strict();

const getWorkspaceInputSchema = z
  .object({
    ...systemShape,
    name: nameSchema,
    view: viewSchema,
  })
  .strict();

const updateRowInputSchema = z
  .object({
    ...systemShape,
    name: nameSchema,
    row: rowSchema.describe("The row values to write."),
    updateMask: z.string().optional().describe("The list of fields to update."),
    view: viewSchema,
  })
  .strict();

const listRowsInputSchema = z
  .object({
    ...systemShape,
    parent: parentSchema,
    filter: z
      .string()
      .optional()
      .describe("Filter expression restricting the returned rows, e.g. name = \"tables/t1/rows/r1\"."),
    orderBy: z.string().optional().describe("Sorting order for the list of rows on createTime/updateTime."),
    pageSize: z
      .number()
      .int()
      .min(0)
      .optional()
      .describe("Maximum number of rows to return; the service caps this at 1000."),
    pageToken: z.string().optional().describe("Page token from a previous ListRows call."),
    view: viewSchema,
  })
  .strict();

const createRowInputSchema = z
  .object({
    ...systemShape,
    parent: parentSchema,
    row: rowSchema.describe("The row to create."),
    view: viewSchema,
  })
  .strict();

const batchCreateInputSchema = z
  .object({
    ...systemShape,
    parent: parentSchema,
    requests: z
      .array(createRowRequestSchema)
      .max(500)
      .describe("Required. Up to 500 rows to create in a single batch."),
  })
  .strict();

const batchDeleteInputSchema = z
  .object({
    ...systemShape,
    parent: parentSchema,
    names: z
      .array(nameSchema)
      .min(1)
      .max(500)
      .describe("Required. Up to 500 row names to delete; all must belong to the parent table."),
  })
  .strict();

const batchUpdateInputSchema = z
  .object({
    ...systemShape,
    parent: parentSchema,
    requests: z
      .array(updateRowRequestSchema)
      .max(500)
      .describe("Required. Up to 500 rows to update in a single batch."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "tables_list",
      description: "Lists tables for the user (GET /v1alpha1/tables).",
      method: "GET",
      path: "/v1alpha1/tables",
      operationId: "area120tables.tables.list",
      inputSchema: listTablesInputSchema,
      handler: (input) =>
        run(listTablesInputSchema, input, async (parsed): Promise<ListTablesResponse> =>
          client.listTables(parsed)
        ),
    },
    {
      name: "workspaces_list",
      description: "Lists workspaces for the user (GET /v1alpha1/workspaces).",
      method: "GET",
      path: "/v1alpha1/workspaces",
      operationId: "area120tables.workspaces.list",
      inputSchema: listWorkspacesInputSchema,
      handler: (input) =>
        run(listWorkspacesInputSchema, input, async (parsed): Promise<ListWorkspacesResponse> =>
          client.listWorkspaces(parsed)
        ),
    },
    {
      name: "rows_delete",
      description: "Deletes a row by resource name (DELETE /v1alpha1/{name}).",
      method: "DELETE",
      path: "/v1alpha1/{name}",
      operationId: "area120tables.tables.rows.delete",
      inputSchema: nameOnlyInputSchema,
      handler: (input) =>
        run(nameOnlyInputSchema, input, async (parsed): Promise<Empty> =>
          client.deleteRow(parsed.name, parsed)
        ),
    },
    {
      name: "workspaces_get",
      description: "Gets a workspace, returning NOT_FOUND when it does not exist (GET /v1alpha1/{name}).",
      method: "GET",
      path: "/v1alpha1/{name}",
      operationId: "area120tables.workspaces.get",
      inputSchema: getWorkspaceInputSchema,
      handler: (input) =>
        run(getWorkspaceInputSchema, input, async (parsed): Promise<Workspace> =>
          client.getWorkspace(parsed.name, parsed)
        ),
    },
    {
      name: "rows_patch",
      description: "Updates a row, optionally limited to an update mask (PATCH /v1alpha1/{name}).",
      method: "PATCH",
      path: "/v1alpha1/{name}",
      operationId: "area120tables.tables.rows.patch",
      inputSchema: updateRowInputSchema,
      handler: (input) =>
        run(updateRowInputSchema, input, async (parsed): Promise<Row> =>
          client.updateRow(parsed.name, parsed.row, parsed)
        ),
    },
    {
      name: "rows_list",
      description: "Lists rows in a table with optional filtering and paging (GET /v1alpha1/{parent}/rows).",
      method: "GET",
      path: "/v1alpha1/{parent}/rows",
      operationId: "area120tables.tables.rows.list",
      inputSchema: listRowsInputSchema,
      handler: (input) =>
        run(listRowsInputSchema, input, async (parsed): Promise<ListRowsResponse> =>
          client.listRows(parsed.parent, parsed)
        ),
    },
    {
      name: "rows_create",
      description: "Creates a row in a table (POST /v1alpha1/{parent}/rows).",
      method: "POST",
      path: "/v1alpha1/{parent}/rows",
      operationId: "area120tables.tables.rows.create",
      inputSchema: createRowInputSchema,
      handler: (input) =>
        run(createRowInputSchema, input, async (parsed): Promise<Row> =>
          client.createRow(parsed.parent, parsed.row, parsed)
        ),
    },
    {
      name: "rows_batchCreate",
      description: "Creates up to 500 rows in one call (POST /v1alpha1/{parent}/rows:batchCreate).",
      method: "POST",
      path: "/v1alpha1/{parent}/rows:batchCreate",
      operationId: "area120tables.tables.rows.batchCreate",
      inputSchema: batchCreateInputSchema,
      handler: (input) =>
        run(batchCreateInputSchema, input, async (parsed): Promise<BatchCreateRowsResponse> =>
          client.batchCreateRows(parsed.parent, { requests: parsed.requests }, parsed)
        ),
    },
    {
      name: "rows_batchDelete",
      description: "Deletes up to 500 rows in one call (POST /v1alpha1/{parent}/rows:batchDelete).",
      method: "POST",
      path: "/v1alpha1/{parent}/rows:batchDelete",
      operationId: "area120tables.tables.rows.batchDelete",
      inputSchema: batchDeleteInputSchema,
      handler: (input) =>
        run(batchDeleteInputSchema, input, async (parsed): Promise<Empty> =>
          client.batchDeleteRows(parsed.parent, { names: parsed.names }, parsed)
        ),
    },
    {
      name: "rows_batchUpdate",
      description: "Updates up to 500 rows in one call (POST /v1alpha1/{parent}/rows:batchUpdate).",
      method: "POST",
      path: "/v1alpha1/{parent}/rows:batchUpdate",
      operationId: "area120tables.tables.rows.batchUpdate",
      inputSchema: batchUpdateInputSchema,
      handler: (input) =>
        run(batchUpdateInputSchema, input, async (parsed): Promise<BatchUpdateRowsResponse> =>
          client.batchUpdateRows(parsed.parent, { requests: parsed.requests }, parsed)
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

export type { BatchCreateRowsResponse, BatchUpdateRowsResponse, Empty, ListRowsResponse, ListTablesResponse, ListWorkspacesResponse, Row, Workspace };
