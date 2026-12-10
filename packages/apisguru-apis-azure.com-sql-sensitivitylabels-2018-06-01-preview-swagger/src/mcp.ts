import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type SensitivityLabel,
  type SensitivityLabelListResult,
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

/** Semantic MCP server exposing every operation of the sensitivity labels API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-sensitivitylabels-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}";
const CURRENT_PATH = `${DATABASE_PATH}/currentSensitivityLabels`;
const RECOMMENDED_PATH = `${DATABASE_PATH}/recommendedSensitivityLabels`;
const LABELS_PATH = `${DATABASE_PATH}/sensitivityLabels`;
const COLUMN_LABEL_PATH = `${DATABASE_PATH}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource");

const serverNameSchema = z.string().min(1).describe("The name of the server");

const databaseNameSchema = z.string().min(1).describe("The name of the database");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for the request, e.g. 2018-06-01-preview");

const filterSchema = z
  .string()
  .optional()
  .describe("An OData filter expression that filters elements in the collection");

const schemaNameSchema = z.string().min(1).describe("The name of the schema");

const tableNameSchema = z.string().min(1).describe("The name of the table");

const columnNameSchema = z.string().min(1).describe("The name of the column");

const sensitivityLabelSourceSchema = z
  .enum(["current", "recommended"])
  .describe("The source of the sensitivity label");

const writableSensitivityLabelSourceSchema = z
  .enum(["current"])
  .describe("The source of the sensitivity label");

const labelPropertiesSchema = z
  .object({
    informationType: z.string().optional().describe("The information type"),
    labelName: z.string().optional().describe("The label name"),
  })
  .strict()
  .describe("Properties of a sensitivity label");

const sensitivityLabelSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    properties: labelPropertiesSchema.optional(),
  })
  .strict()
  .describe("A sensitivity label");

const databaseShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  databaseName: databaseNameSchema,
};

const listSchema = z
  .object({
    ...databaseShape,
    filter: filterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const columnLabelSchema = z
  .object({
    ...databaseShape,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    columnName: columnNameSchema,
    sensitivityLabelSource: sensitivityLabelSourceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const writableColumnLabelSchema = z
  .object({
    ...databaseShape,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    columnName: columnNameSchema,
    sensitivityLabelSource: writableSensitivityLabelSourceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...databaseShape,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    columnName: columnNameSchema,
    sensitivityLabelSource: writableSensitivityLabelSourceSchema,
    apiVersion: apiVersionSchema,
    body: sensitivityLabelSchema.describe("The column sensitivity label resource"),
  })
  .strict();

type ListInput = z.infer<typeof listSchema>;
type ColumnLabelInput = z.infer<typeof columnLabelSchema>;
type WritableColumnLabelInput = z.infer<typeof writableColumnLabelSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;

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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
      name: "sensitivity_labels_list_current_by_database",
      description: `Gets the current sensitivity labels of a given database from GET ${CURRENT_PATH}.`,
      method: "GET",
      path: CURRENT_PATH,
      operationId: "SensitivityLabels_ListCurrentByDatabase",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed: ListInput): Promise<SensitivityLabelListResult> =>
            client.listCurrentByDatabase({ ...parsed })
        ),
    },
    {
      name: "sensitivity_labels_list_recommended_by_database",
      description: `Gets the recommended sensitivity labels of a given database from GET ${RECOMMENDED_PATH}.`,
      method: "GET",
      path: RECOMMENDED_PATH,
      operationId: "SensitivityLabels_ListRecommendedByDatabase",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed: ListInput): Promise<SensitivityLabelListResult> =>
            client.listRecommendedByDatabase({ ...parsed })
        ),
    },
    {
      name: "sensitivity_labels_list_by_database",
      description: `Gets the current and recommended sensitivity labels of a given database from GET ${LABELS_PATH}.`,
      method: "GET",
      path: LABELS_PATH,
      operationId: "SensitivityLabels_ListByDatabase",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed: ListInput): Promise<SensitivityLabelListResult> =>
            client.listByDatabase({ ...parsed })
        ),
    },
    {
      name: "sensitivity_labels_get",
      description: `Gets the sensitivity label of a given column from GET ${COLUMN_LABEL_PATH}.`,
      method: "GET",
      path: COLUMN_LABEL_PATH,
      operationId: "SensitivityLabels_Get",
      inputSchema: columnLabelSchema,
      handler: (input) =>
        run(
          columnLabelSchema,
          input,
          async (parsed: ColumnLabelInput): Promise<SensitivityLabel> => client.getLabel({ ...parsed })
        ),
    },
    {
      name: "sensitivity_labels_create_or_update",
      description: `Creates or updates the sensitivity label of a given column with PUT ${COLUMN_LABEL_PATH}.`,
      method: "PUT",
      path: COLUMN_LABEL_PATH,
      operationId: "SensitivityLabels_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed: CreateOrUpdateInput): Promise<SensitivityLabel> =>
            client.createOrUpdateLabel({ ...parsed })
        ),
    },
    {
      name: "sensitivity_labels_delete",
      description: `Deletes the sensitivity label of a given column with DELETE ${COLUMN_LABEL_PATH}.`,
      method: "DELETE",
      path: COLUMN_LABEL_PATH,
      operationId: "SensitivityLabels_Delete",
      inputSchema: writableColumnLabelSchema,
      handler: (input) =>
        run(
          writableColumnLabelSchema,
          input,
          async (parsed: WritableColumnLabelInput): Promise<void> => client.deleteLabel({ ...parsed })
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
