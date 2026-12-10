import { z } from "zod";
import {
  ApiError,
  WorkloadGroupsClient,
  type WorkloadGroup,
  type WorkloadGroupDeleteResult,
  type WorkloadGroupListResult,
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

/** Semantic MCP server exposing every operation of the workload groups API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-workloadgroups-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups";
const ITEM_PATH = `${COLLECTION_PATH}/{workloadGroupName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The resource group that contains the server.");
const serverNameSchema = z.string().min(1).describe("The name of the Azure SQL server.");
const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const workloadGroupNameSchema = z.string().min(1).describe("The name of the workload group.");

const collectionParams = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  databaseName: databaseNameSchema,
};

const workloadGroupPropertiesSchema: z.ZodType<NonNullable<WorkloadGroup["properties"]>> = z
  .object({
    importance: z.string().optional().describe("The workload group importance level."),
    maxResourcePercent: z
      .number()
      .int()
      .optional()
      .describe("The workload group cap percentage resource."),
    maxResourcePercentPerRequest: z
      .number()
      .optional()
      .describe("The workload group request maximum grant percentage."),
    minResourcePercent: z
      .number()
      .int()
      .optional()
      .describe("The workload group minimum percentage resource."),
    minResourcePercentPerRequest: z
      .number()
      .optional()
      .describe("The workload group request minimum grant percentage."),
    queryExecutionTimeout: z
      .number()
      .int()
      .optional()
      .describe("The workload group query execution timeout."),
  })
  .strict();

const workloadGroupSchema: z.ZodType<WorkloadGroup> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: workloadGroupPropertiesSchema.optional().describe("Workload group definition."),
  })
  .strict();

const listByDatabaseSchema = z.object(collectionParams).strict();

const getSchema = z
  .object({ ...collectionParams, workloadGroupName: workloadGroupNameSchema })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...collectionParams,
    workloadGroupName: workloadGroupNameSchema,
    body: workloadGroupSchema.describe("The requested workload group state."),
  })
  .strict();

const deleteSchema = getSchema;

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
export function createMcpTools(client: WorkloadGroupsClient): readonly McpTool[] {
  return [
    {
      name: "workload_groups_list_by_database",
      description: "Gets the list of workload groups defined on a database.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "WorkloadGroups_ListByDatabase",
      inputSchema: listByDatabaseSchema,
      handler: (input) =>
        run(
          listByDatabaseSchema,
          input,
          async (parsed): Promise<WorkloadGroupListResult> => client.listByDatabase(parsed)
        ),
    },
    {
      name: "workload_groups_get",
      description: "Gets a single workload group of a database.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "WorkloadGroups_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<WorkloadGroup> => client.get(parsed)),
    },
    {
      name: "workload_groups_create_or_update",
      description: "Creates or updates a workload group on a database.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "WorkloadGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<WorkloadGroup> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                serverName: parsed.serverName,
                databaseName: parsed.databaseName,
                workloadGroupName: parsed.workloadGroupName,
              },
              parsed.body
            )
        ),
    },
    {
      name: "workload_groups_delete",
      description: "Deletes a workload group from a database.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "WorkloadGroups_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(
          deleteSchema,
          input,
          async (parsed): Promise<WorkloadGroupDeleteResult> => client.delete(parsed)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WorkloadGroupsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkloadGroupsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorkloadGroupsClient());
