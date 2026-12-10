import { z } from "zod";
import {
  ApiError,
  WorkloadClassifiersClient,
  type WorkloadClassifier,
  type WorkloadClassifierKey,
  type WorkloadClassifierListResult,
  type WorkloadClassifierScope,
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

/** Semantic MCP server exposing every operation of the Azure SQL Workload Classifiers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-sql-workloadclassifiers-2019-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers";
const ITEM_PATH = `${COLLECTION_PATH}/{workloadClassifierName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the resource.");
const serverNameSchema = z.string().min(1).describe("The name of the server.");
const databaseNameSchema = z.string().min(1).describe("The name of the database.");
const workloadGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the workload group from which to receive the classifiers.");
const workloadClassifierNameSchema = z
  .string()
  .min(1)
  .describe("The name of the workload classifier.");

const scopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  serverName: serverNameSchema,
  databaseName: databaseNameSchema,
  workloadGroupName: workloadGroupNameSchema,
} as const;

const keyShape = {
  ...scopeShape,
  workloadClassifierName: workloadClassifierNameSchema,
} as const;

const listByWorkloadGroupSchema = z.object(scopeShape).strict();
const getSchema = z.object(keyShape).strict();
const deleteSchema = z.object(keyShape).strict();

const workloadClassifierPropertiesSchema = z
  .object({
    context: z.string().optional().describe("The workload classifier context."),
    endTime: z.string().optional().describe("The workload classifier end time for classification."),
    importance: z.string().optional().describe("The workload classifier importance."),
    label: z.string().optional().describe("The workload classifier label."),
    memberName: z.string().min(1).describe("The workload classifier member name."),
    startTime: z.string().optional().describe("The workload classifier start time for classification."),
  })
  .strict();

const workloadClassifierSchema: z.ZodType<WorkloadClassifier> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: workloadClassifierPropertiesSchema.optional().describe("Workload classifier properties."),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...keyShape,
    body: workloadClassifierSchema.describe("The properties of the workload classifier."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data === undefined ? null : data);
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

function toScope(parsed: z.infer<typeof listByWorkloadGroupSchema>): WorkloadClassifierScope {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    serverName: parsed.serverName,
    databaseName: parsed.databaseName,
    workloadGroupName: parsed.workloadGroupName,
  };
}

function toKey(parsed: z.infer<typeof getSchema>): WorkloadClassifierKey {
  return {
    ...toScope(parsed),
    workloadClassifierName: parsed.workloadClassifierName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (spec path/method order). */
export function createMcpTools(client: WorkloadClassifiersClient): readonly McpTool[] {
  return [
    {
      name: "workload_classifiers_list_by_workload_group",
      description: "Gets the list of workload classifiers for a workload group.",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "WorkloadClassifiers_ListByWorkloadGroup",
      inputSchema: listByWorkloadGroupSchema,
      handler: (input) =>
        run(
          listByWorkloadGroupSchema,
          input,
          async (parsed): Promise<WorkloadClassifierListResult> =>
            client.listByWorkloadGroup(toScope(parsed))
        ),
    },
    {
      name: "workload_classifiers_delete",
      description: "Deletes a workload classifier.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "WorkloadClassifiers_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<null> => {
          await client.delete(toKey(parsed));
          return null;
        }),
    },
    {
      name: "workload_classifiers_get",
      description: "Gets a workload classifier.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "WorkloadClassifiers_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<WorkloadClassifier> => client.get(toKey(parsed))),
    },
    {
      name: "workload_classifiers_create_or_update",
      description: "Creates or updates a workload classifier.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "WorkloadClassifiers_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<WorkloadClassifier> =>
            client.createOrUpdate(toKey(parsed), parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WorkloadClassifiersClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WorkloadClassifiersClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WorkloadClassifiersClient());
