import { z } from "zod";
import {
  ApiError,
  ManagedDatabaseSensitivityLabelsClient,
  type SensitivityLabel,
  type SensitivityLabelListResult,
  type SensitivityLabelRank,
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-sql-manageddatabasesensitivitylabels-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const DATABASE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/managedInstances/{managedInstanceName}/databases/{databaseName}";

const COLUMN_PATH = `${DATABASE_PATH}/schemas/{schemaName}/tables/{tableName}/columns/{columnName}/sensitivityLabels/{sensitivityLabelSource}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription ID that identifies an Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const managedInstanceNameSchema = z.string().min(1).describe("The name of the managed instance.");
const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const schemaNameSchema = z.string().min(1).describe("The name of the schema.");
const tableNameSchema = z.string().min(1).describe("The name of the table.");
const columnNameSchema = z.string().min(1).describe("The name of the column.");

const labelRankSchema = z
  .enum(["None", "Low", "Medium", "High", "Critical"])
  .describe("The rank of the sensitivity label.");

const sensitivityLabelPropertiesSchema: z.ZodType<SensitivityLabel["properties"]> = z
  .object({
    informationType: z.string().optional().describe("The information type."),
    informationTypeId: z.string().optional().describe("The information type ID."),
    isDisabled: z
      .boolean()
      .optional()
      .describe(
        "Is sensitivity recommendation disabled. Applicable for recommended sensitivity label only."
      ),
    labelId: z.string().optional().describe("The label ID."),
    labelName: z.string().optional().describe("The label name."),
    rank: labelRankSchema.optional(),
  })
  .strict();

const sensitivityLabelSchema: z.ZodType<SensitivityLabel> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: sensitivityLabelPropertiesSchema.optional().describe("Properties of a sensitivity label."),
  })
  .strict();

const listCurrentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("An OData filter expression that filters elements in the collection."),
  })
  .strict();

const listRecommendedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    includeDisabledRecommendations: z
      .boolean()
      .optional()
      .describe("Specifies whether to include disabled recommendations or not."),
    skipToken: z.string().min(1).optional().describe("Continuation token for the next page of results."),
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("An OData filter expression that filters elements in the collection."),
  })
  .strict();

const readColumnSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    columnName: columnNameSchema,
    sensitivityLabelSource: z
      .enum(["current", "recommended"])
      .describe("The source of the sensitivity label."),
  })
  .strict();

const writeColumnSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    columnName: columnNameSchema,
    sensitivityLabelSource: z.enum(["current"]).describe("The source of the sensitivity label."),
  })
  .strict();

const createOrUpdateSchema = writeColumnSchema
  .extend({
    body: sensitivityLabelSchema.describe("The column sensitivity label resource."),
  })
  .strict();

const recommendationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    managedInstanceName: managedInstanceNameSchema,
    databaseName: databaseNameSchema,
    schemaName: schemaNameSchema,
    tableName: tableNameSchema,
    columnName: columnNameSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(
  client: ManagedDatabaseSensitivityLabelsClient
): readonly McpTool[] {
  return [
    {
      name: "managed_database_sensitivity_labels_list_current_by_database",
      description: "Gets the sensitivity labels of a given database.",
      method: "GET",
      path: `${DATABASE_PATH}/currentSensitivityLabels`,
      operationId: "ManagedDatabaseSensitivityLabels_ListCurrentByDatabase",
      inputSchema: listCurrentSchema,
      handler: (input) =>
        run(
          listCurrentSchema,
          input,
          async (parsed): Promise<SensitivityLabelListResult> =>
            client.listCurrentByDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName,
              parsed.databaseName,
              { filter: parsed.filter }
            )
        ),
    },
    {
      name: "managed_database_sensitivity_labels_list_recommended_by_database",
      description: "Gets the recommended sensitivity labels of a given database.",
      method: "GET",
      path: `${DATABASE_PATH}/recommendedSensitivityLabels`,
      operationId: "ManagedDatabaseSensitivityLabels_ListRecommendedByDatabase",
      inputSchema: listRecommendedSchema,
      handler: (input) =>
        run(
          listRecommendedSchema,
          input,
          async (parsed): Promise<SensitivityLabelListResult> =>
            client.listRecommendedByDatabase(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName,
              parsed.databaseName,
              {
                includeDisabledRecommendations: parsed.includeDisabledRecommendations,
                skipToken: parsed.skipToken,
                filter: parsed.filter,
              }
            )
        ),
    },
    {
      name: "managed_database_sensitivity_labels_get",
      description: "Gets the sensitivity label of a given column.",
      method: "GET",
      path: COLUMN_PATH,
      operationId: "ManagedDatabaseSensitivityLabels_Get",
      inputSchema: readColumnSchema,
      handler: (input) =>
        run(
          readColumnSchema,
          input,
          async (parsed): Promise<SensitivityLabel> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName,
              parsed.databaseName,
              parsed.schemaName,
              parsed.tableName,
              parsed.columnName,
              parsed.sensitivityLabelSource
            )
        ),
    },
    {
      name: "managed_database_sensitivity_labels_create_or_update",
      description: "Creates or updates the sensitivity label of a given column.",
      method: "PUT",
      path: COLUMN_PATH,
      operationId: "ManagedDatabaseSensitivityLabels_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<SensitivityLabel> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.managedInstanceName,
              parsed.databaseName,
              parsed.schemaName,
              parsed.tableName,
              parsed.columnName,
              parsed.sensitivityLabelSource,
              parsed.body
            )
        ),
    },
    {
      name: "managed_database_sensitivity_labels_delete",
      description: "Deletes the sensitivity label of a given column.",
      method: "DELETE",
      path: COLUMN_PATH,
      operationId: "ManagedDatabaseSensitivityLabels_Delete",
      inputSchema: writeColumnSchema,
      handler: (input) =>
        run(writeColumnSchema, input, async (parsed): Promise<void> => {
          await client.delete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.managedInstanceName,
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.columnName,
            parsed.sensitivityLabelSource
          );
        }),
    },
    {
      name: "managed_database_sensitivity_labels_disable_recommendation",
      description: "Disables sensitivity recommendations on a given column.",
      method: "POST",
      path: `${COLUMN_PATH}/disable`,
      operationId: "ManagedDatabaseSensitivityLabels_DisableRecommendation",
      inputSchema: recommendationSchema,
      handler: (input) =>
        run(recommendationSchema, input, async (parsed): Promise<void> => {
          await client.disableRecommendation(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.managedInstanceName,
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.columnName
          );
        }),
    },
    {
      name: "managed_database_sensitivity_labels_enable_recommendation",
      description:
        "Enables sensitivity recommendations on a given column (recommendations are enabled by default on all columns).",
      method: "POST",
      path: `${COLUMN_PATH}/enable`,
      operationId: "ManagedDatabaseSensitivityLabels_EnableRecommendation",
      inputSchema: recommendationSchema,
      handler: (input) =>
        run(recommendationSchema, input, async (parsed): Promise<void> => {
          await client.enableRecommendation(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.managedInstanceName,
            parsed.databaseName,
            parsed.schemaName,
            parsed.tableName,
            parsed.columnName
          );
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ManagedDatabaseSensitivityLabelsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new ManagedDatabaseSensitivityLabelsClient()
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(
  new ManagedDatabaseSensitivityLabelsClient()
);

export type { SensitivityLabelRank };
