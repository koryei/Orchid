import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type OperationListResult,
  type ResourceGroupParams,
  type SubscriptionParams,
  type Workspace,
  type WorkspaceCreateParams,
  type WorkspaceKeysResponse,
  type WorkspaceListResult,
  type WorkspaceParams,
  type WorkspaceUpdateParams,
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

/** Semantic MCP server exposing every operation of the workspaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearning-workspaces-2016-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearning/operations";
const WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/workspaces";
const RESOURCE_GROUP_WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces";
const WORKSPACE_PATH = `${RESOURCE_GROUP_WORKSPACES_PATH}/{workspaceName}`;
const LIST_WORKSPACE_KEYS_PATH = `${WORKSPACE_PATH}/listWorkspaceKeys`;
const RESYNC_STORAGE_KEYS_PATH = `${WORKSPACE_PATH}/resyncStorageKeys`;

const WORKSPACE_STATES = [
  "Deleted",
  "Enabled",
  "Disabled",
  "Migrated",
  "Updated",
  "Registered",
  "Unregistered",
] as const;

const WORKSPACE_TYPES = [
  "Production",
  "Free",
  "Anonymous",
  "PaidStandard",
  "PaidPremium",
] as const;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The client API version, e.g. 2016-04-01");

const subscriptionIdSchema = z.string().min(1).describe("The Microsoft Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group to which the machine learning workspace belongs");

const workspaceNameSchema = z.string().min(1).describe("The name of the machine learning workspace");

const commonShape = { apiVersion: apiVersionSchema };

const workspacePropertiesSchema = z
  .object({
    keyVaultIdentifierId: z
      .string()
      .optional()
      .describe("The key vault identifier used for encrypted workspaces"),
    ownerEmail: z.string().optional().describe("The email id of the owner for this workspace"),
    userStorageAccountId: z
      .string()
      .optional()
      .describe("The fully qualified arm id of the storage account associated with this workspace"),
  })
  .strict();

const workspaceSchema = z
  .object({
    location: z.string().min(1).describe("The location of the resource"),
    tags: z.record(z.string()).optional().describe("The tags of the resource"),
    properties: workspacePropertiesSchema.optional().describe("The properties of the workspace"),
  })
  .strict();

const workspaceUpdateParametersSchema = z
  .object({
    tags: z
      .record(z.string())
      .optional()
      .describe("The resource tags for the machine learning workspace"),
    properties: z
      .object({
        keyVaultIdentifierId: z
          .string()
          .optional()
          .describe("The key vault identifier used for encrypted workspaces"),
        workspaceState: z
          .enum(WORKSPACE_STATES)
          .optional()
          .describe("The current state of workspace resource"),
      })
      .strict()
      .optional()
      .describe("The parameters for updating the properties of a machine learning workspace"),
  })
  .strict();

const listOperationsSchema = z.object({ ...commonShape }).strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, ...commonShape })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    ...commonShape,
  })
  .strict();

const workspaceParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    ...commonShape,
  })
  .strict();

const createWorkspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    body: workspaceSchema.describe("The parameters for creating or updating a workspace"),
    ...commonShape,
  })
  .strict();

const updateWorkspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    body: workspaceUpdateParametersSchema.describe(
      "The parameters for updating a machine learning workspace"
    ),
    ...commonShape,
  })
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
      name: "operations_list",
      description: `Lists all available Azure Machine Learning Studio REST API operations with GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed: CommonParams): Promise<OperationListResult> =>
          client.listOperations(parsed)
        ),
    },
    {
      name: "workspaces_list",
      description: `Lists all machine learning workspaces under a subscription with GET ${WORKSPACES_PATH}.`,
      method: "GET",
      path: WORKSPACES_PATH,
      operationId: "Workspaces_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed: SubscriptionParams): Promise<WorkspaceListResult> =>
          client.listWorkspaces(parsed)
        ),
    },
    {
      name: "workspaces_list_by_resource_group",
      description: `Lists all machine learning workspaces under a resource group with GET ${RESOURCE_GROUP_WORKSPACES_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_WORKSPACES_PATH,
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed: ResourceGroupParams): Promise<WorkspaceListResult> =>
          client.listWorkspacesByResourceGroup(parsed)
        ),
    },
    {
      name: "workspaces_get",
      description: `Gets the properties of the specified machine learning workspace with GET ${WORKSPACE_PATH}.`,
      method: "GET",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Get",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed: WorkspaceParams): Promise<Workspace> =>
          client.getWorkspace(parsed)
        ),
    },
    {
      name: "workspaces_create_or_update",
      description: `Creates or updates a machine learning workspace with PUT ${WORKSPACE_PATH}.`,
      method: "PUT",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: createWorkspaceSchema,
      handler: (input) =>
        run(createWorkspaceSchema, input, async (parsed: WorkspaceCreateParams): Promise<Workspace> =>
          client.createOrUpdateWorkspace(parsed)
        ),
    },
    {
      name: "workspaces_update",
      description: `Updates a machine learning workspace with PATCH ${WORKSPACE_PATH}.`,
      method: "PATCH",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Update",
      inputSchema: updateWorkspaceSchema,
      handler: (input) =>
        run(updateWorkspaceSchema, input, async (parsed: WorkspaceUpdateParams): Promise<Workspace> =>
          client.updateWorkspace(parsed)
        ),
    },
    {
      name: "workspaces_delete",
      description: `Deletes a machine learning workspace with DELETE ${WORKSPACE_PATH}.`,
      method: "DELETE",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Delete",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed: WorkspaceParams): Promise<void> =>
          client.deleteWorkspace(parsed)
        ),
    },
    {
      name: "workspaces_list_workspace_keys",
      description: `Lists the authorization keys associated with a workspace with POST ${LIST_WORKSPACE_KEYS_PATH}.`,
      method: "POST",
      path: LIST_WORKSPACE_KEYS_PATH,
      operationId: "Workspaces_ListWorkspaceKeys",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed: WorkspaceParams): Promise<WorkspaceKeysResponse> =>
          client.listWorkspaceKeys(parsed)
        ),
    },
    {
      name: "workspaces_resync_storage_keys",
      description: `Resyncs the storage keys associated with a workspace with POST ${RESYNC_STORAGE_KEYS_PATH}.`,
      method: "POST",
      path: RESYNC_STORAGE_KEYS_PATH,
      operationId: "Workspaces_ResyncStorageKeys",
      inputSchema: workspaceParamsSchema,
      handler: (input) =>
        run(workspaceParamsSchema, input, async (parsed: WorkspaceParams): Promise<void> =>
          client.resyncStorageKeys(parsed)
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
