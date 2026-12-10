import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationListResult,
  type Workspace,
  type WorkspaceKeysResponse,
  type WorkspaceListResult,
  type WorkspaceUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Azure Machine Learning Workspaces API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearning-workspaces-2019-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER_BASE = "/providers/Microsoft.MachineLearning";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning";
const WORKSPACES_BASE = `${SUBSCRIPTION_BASE}/workspaces`;
const RESOURCE_GROUP_WORKSPACES_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces";
const WORKSPACE_BASE = `${RESOURCE_GROUP_WORKSPACES_BASE}/{workspaceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Microsoft Azure subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group to which the machine learning workspace belongs");

const workspaceNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
  .describe("The name of the machine learning workspace");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-10-01)");

const providerOnlySchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workspaceOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workspaceStateSchema = z.enum([
  "Deleted",
  "Enabled",
  "Disabled",
  "Migrated",
  "Updated",
  "Registered",
  "Unregistered",
]);

const workspaceTypeSchema = z.enum(["Production", "Free", "Anonymous", "PaidStandard", "PaidPremium"]);

const skuSchema = z
  .object({
    name: z.string().min(1).optional().describe("Name of the sku"),
    tier: z.string().min(1).optional().describe("Tier of the sku like Basic or Enterprise"),
  })
  .strict();

const workspacePropertiesSchema = z
  .object({
    creationTime: z.string().min(1).optional().describe("The creation time for this workspace resource"),
    keyVaultIdentifierId: z.string().min(1).optional().describe("The key vault identifier used for encrypted workspaces"),
    ownerEmail: z.string().min(1).describe("The email id of the owner for this workspace"),
    studioEndpoint: z.string().min(1).optional().describe("The regional studio endpoint hosting this workspace"),
    userStorageAccountId: z
      .string()
      .min(1)
      .describe("The fully qualified arm id of the storage account associated with this workspace"),
    workspaceId: z.string().min(1).optional().describe("The immutable id associated with this workspace"),
    workspaceState: workspaceStateSchema.optional(),
    workspaceType: workspaceTypeSchema.optional(),
  })
  .strict();

const workspaceBodySchema = z
  .object({
    id: z.string().min(1).optional(),
    location: z.string().min(1).describe("The location of the resource"),
    name: z.string().min(1).optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional().describe("The tags of the resource"),
    type: z.string().min(1).optional(),
    properties: workspacePropertiesSchema.optional(),
  })
  .strict();

const workspaceUpdatePropertiesSchema = z
  .object({
    keyVaultIdentifierId: z.string().min(1).optional(),
    sku: skuSchema.optional(),
    workspaceState: workspaceStateSchema.optional(),
  })
  .strict();

const updateBodySchema = z
  .object({
    properties: workspaceUpdatePropertiesSchema.optional(),
    tags: z.record(z.string()).optional().describe("The resource tags for the machine learning workspace"),
  })
  .strict();

const createWorkspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    workspace: workspaceBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateWorkspaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    parameters: updateBodySchema,
    apiVersion: apiVersionSchema,
  })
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

function workspaceParams(parsed: {
  resourceGroupName: string;
  workspaceName: string;
}): { resourceGroupName: string; workspaceName: string } {
  return { resourceGroupName: parsed.resourceGroupName, workspaceName: parsed.workspaceName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Azure Machine Learning Studio REST API operations.",
      method: "GET",
      path: `${PROVIDER_BASE}/operations`,
      operationId: "Operations_List",
      inputSchema: providerOnlySchema,
      handler: (input) =>
        run(providerOnlySchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_list",
      description: "Lists all the available machine learning workspaces under the specified subscription.",
      method: "GET",
      path: WORKSPACES_BASE,
      operationId: "Workspaces_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<WorkspaceListResult> =>
          client.listWorkspaces({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_list_by_resource_group",
      description: "Lists all the available machine learning workspaces under the specified resource group.",
      method: "GET",
      path: RESOURCE_GROUP_WORKSPACES_BASE,
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<WorkspaceListResult> =>
          client.listWorkspacesByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_delete",
      description: "Deletes a machine learning workspace.",
      method: "DELETE",
      path: WORKSPACE_BASE,
      operationId: "Workspaces_Delete",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, async (parsed): Promise<null> => {
          await client.deleteWorkspace(workspaceParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "workspaces_get",
      description: "Gets the properties of the specified machine learning workspace.",
      method: "GET",
      path: WORKSPACE_BASE,
      operationId: "Workspaces_Get",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, async (parsed): Promise<Workspace> =>
          client.getWorkspace(workspaceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_update",
      description: "Updates a machine learning workspace with the specified parameters.",
      method: "PATCH",
      path: WORKSPACE_BASE,
      operationId: "Workspaces_Update",
      inputSchema: updateWorkspaceSchema,
      handler: (input) =>
        run(updateWorkspaceSchema, input, async (parsed): Promise<Workspace> => {
          const body: WorkspaceUpdateParameters = parsed.parameters;
          return client.updateWorkspace(workspaceParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "workspaces_create_or_update",
      description: "Creates or updates a workspace with the specified parameters.",
      method: "PUT",
      path: WORKSPACE_BASE,
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: createWorkspaceSchema,
      handler: (input) =>
        run(createWorkspaceSchema, input, async (parsed): Promise<Workspace> => {
          const body: Workspace = parsed.workspace;
          return client.createOrUpdateWorkspace(workspaceParams(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "workspaces_list_workspace_keys",
      description: "List the authorization keys associated with this workspace.",
      method: "POST",
      path: `${WORKSPACE_BASE}/listWorkspaceKeys`,
      operationId: "Workspaces_ListWorkspaceKeys",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, async (parsed): Promise<WorkspaceKeysResponse> =>
          client.listWorkspaceKeys(workspaceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_resync_storage_keys",
      description: "Resync storage keys associated with this workspace.",
      method: "POST",
      path: `${WORKSPACE_BASE}/resyncStorageKeys`,
      operationId: "Workspaces_ResyncStorageKeys",
      inputSchema: workspaceOnlySchema,
      handler: (input) =>
        run(workspaceOnlySchema, input, async (parsed): Promise<null> => {
          await client.resyncStorageKeys(workspaceParams(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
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
