import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ComputeResource,
  type ComputeSecrets,
  type ListWorkspaceKeysResult,
  type OperationListResult,
  type PaginatedComputeResourcesList,
  type Workspace,
  type WorkspaceListResult,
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

/** Semantic MCP server exposing every operation of the Azure ML Workspaces RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "apisguru-apis-azure.com-machinelearningservices-machinelearningservices-2018-03-01-preview";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.MachineLearningServices/operations";
const SUBSCRIPTION_WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces";
const GROUP_WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces";
const WORKSPACE_PATH = `${GROUP_WORKSPACES_PATH}/{workspaceName}`;
const COMPUTES_PATH = `${WORKSPACE_PATH}/computes`;
const COMPUTE_PATH = `${COMPUTES_PATH}/{computeName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the Azure Machine Learning resource provider API, e.g. 2018-03-01-preview");

const subscriptionIdSchema = z.string().min(1).describe("Azure subscription identifier.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the resource group in which the workspace is located.");

const workspaceNameSchema = z.string().min(1).describe("Name of the Azure Machine Learning workspace.");

const computeNameSchema = z.string().min(1).describe("Name of the Azure Machine Learning compute.");

const skiptokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token for pagination ($skiptoken).");

const tagsSchema = z.record(z.string()).describe("Resource tags as key/value pairs.");

const workspacePropertiesUpdateSchema = z
  .object({
    description: z.string().optional().describe("The description of this workspace."),
    friendlyName: z.string().optional().describe("The friendly name for this workspace."),
  })
  .strict();

const workspaceUpdateParametersSchema = z
  .object({
    properties: workspacePropertiesUpdateSchema
      .optional()
      .describe("The properties to update on the machine learning workspace."),
    tags: tagsSchema.optional().describe("The resource tags for the machine learning workspace."),
  })
  .strict();

const workspacePropertiesSchema = z
  .object({
    applicationInsights: z.string().optional(),
    batchaiWorkspace: z.string().optional(),
    containerRegistry: z.string().optional(),
    creationTime: z.string().optional(),
    description: z.string().optional(),
    discoveryUrl: z.string().optional(),
    friendlyName: z.string().optional(),
    keyVault: z.string().optional(),
    provisioningState: z
      .enum(["Unknown", "Updating", "Creating", "Deleting", "Succeeded", "Failed", "Canceled"])
      .optional(),
    storageAccount: z.string().optional(),
    workspaceId: z.string().optional(),
  })
  .strict();

const identitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["SystemAssigned"]).optional(),
  })
  .strict();

const workspaceSchema = z
  .object({
    id: z.string().optional(),
    identity: identitySchema.optional(),
    location: z.string().optional().describe("Specifies the location of the resource."),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: workspacePropertiesSchema
      .optional()
      .describe("The properties of the machine learning workspace."),
  })
  .strict();

const computeTypeSchema = z.enum(["AKS", "BatchAI", "DataFactory", "VirtualMachine", "HDInsight"]);

const computePropertiesSchema = z
  .object({
    computeLocation: z.string().optional(),
    computeType: computeTypeSchema.optional(),
    createdOn: z.string().optional(),
    description: z.string().optional(),
    modifiedOn: z.string().optional(),
    provisioningState: z
      .enum(["Unknown", "Updating", "Creating", "Deleting", "Succeeded", "Failed", "Canceled"])
      .optional(),
    resourceId: z.string().optional(),
  })
  .strict();

const computeResourceSchema = z
  .object({
    id: z.string().optional(),
    identity: identitySchema.optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: computePropertiesSchema.optional(),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const listBySubscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workspaceSchemaArgs = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const workspaceCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    apiVersion: apiVersionSchema,
    body: workspaceSchema.describe("The parameters for creating or updating a workspace."),
  })
  .strict();

const workspaceUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    apiVersion: apiVersionSchema,
    body: workspaceUpdateParametersSchema.describe(
      "The parameters for updating a machine learning workspace."
    ),
  })
  .strict();

const computesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    skiptoken: skiptokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const computeSchemaArgs = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    computeName: computeNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const computeCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    workspaceName: workspaceNameSchema,
    computeName: computeNameSchema,
    apiVersion: apiVersionSchema,
    body: computeResourceSchema.describe("Payload with Machine Learning compute definition."),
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
      description:
        "Lists all of the available Azure Machine Learning Workspaces REST API operations from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "workspaces_list_by_subscription",
      description:
        "Lists all the available machine learning workspaces under the specified subscription from GET " +
        `${SUBSCRIPTION_WORKSPACES_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_WORKSPACES_PATH,
      operationId: "Workspaces_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<WorkspaceListResult> =>
          client.workspacesListBySubscription({
            subscriptionId: parsed.subscriptionId,
            skiptoken: parsed.skiptoken,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_list_by_resource_group",
      description:
        "Lists all the available machine learning workspaces under the specified resource group from GET " +
        `${GROUP_WORKSPACES_PATH}.`,
      method: "GET",
      path: GROUP_WORKSPACES_PATH,
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<WorkspaceListResult> =>
          client.workspacesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            skiptoken: parsed.skiptoken,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "workspaces_delete",
      description: `Deletes a machine learning workspace from DELETE ${WORKSPACE_PATH}.`,
      method: "DELETE",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Delete",
      inputSchema: workspaceSchemaArgs,
      handler: (input) =>
        run(workspaceSchemaArgs, input, async (parsed): Promise<void> => {
          await client.workspacesDelete(parsed);
        }),
    },
    {
      name: "workspaces_get",
      description: `Gets the properties of the specified machine learning workspace from GET ${WORKSPACE_PATH}.`,
      method: "GET",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Get",
      inputSchema: workspaceSchemaArgs,
      handler: (input) =>
        run(workspaceSchemaArgs, input, async (parsed): Promise<Workspace> => client.workspacesGet(parsed)),
    },
    {
      name: "workspaces_update",
      description:
        "Updates a machine learning workspace with the specified parameters from PATCH " +
        `${WORKSPACE_PATH}.`,
      method: "PATCH",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Update",
      inputSchema: workspaceUpdateSchema,
      handler: (input) =>
        run(
          workspaceUpdateSchema,
          input,
          async (parsed): Promise<Workspace> =>
            client.workspacesUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "workspaces_create_or_update",
      description:
        "Creates or updates a workspace with the specified parameters from PUT " + `${WORKSPACE_PATH}.`,
      method: "PUT",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: workspaceCreateSchema,
      handler: (input) =>
        run(
          workspaceCreateSchema,
          input,
          async (parsed): Promise<Workspace> =>
            client.workspacesCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "machine_learning_compute_list_by_workspace",
      description: `Gets computes in the specified workspace from GET ${COMPUTES_PATH}.`,
      method: "GET",
      path: COMPUTES_PATH,
      operationId: "MachineLearningCompute_ListByWorkspace",
      inputSchema: computesListSchema,
      handler: (input) =>
        run(computesListSchema, input, async (parsed): Promise<PaginatedComputeResourcesList> =>
          client.machineLearningComputeListByWorkspace({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            workspaceName: parsed.workspaceName,
            skiptoken: parsed.skiptoken,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "machine_learning_compute_delete",
      description: `Deletes the specified Machine Learning compute from DELETE ${COMPUTE_PATH}.`,
      method: "DELETE",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Delete",
      inputSchema: computeSchemaArgs,
      handler: (input) =>
        run(computeSchemaArgs, input, async (parsed): Promise<void> => {
          await client.machineLearningComputeDelete(parsed);
        }),
    },
    {
      name: "machine_learning_compute_get",
      description:
        "Gets a compute definition by its name; secrets are not returned (use listKeys) from GET " +
        `${COMPUTE_PATH}.`,
      method: "GET",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Get",
      inputSchema: computeSchemaArgs,
      handler: (input) =>
        run(
          computeSchemaArgs,
          input,
          async (parsed): Promise<ComputeResource> => client.machineLearningComputeGet(parsed)
        ),
    },
    {
      name: "machine_learning_compute_system_update",
      description: `Runs a system update on a Machine Learning compute from POST ${COMPUTE_PATH}.`,
      method: "POST",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_SystemUpdate",
      inputSchema: computeSchemaArgs,
      handler: (input) =>
        run(computeSchemaArgs, input, async (parsed): Promise<void> => {
          await client.machineLearningComputeSystemUpdate(parsed);
        }),
    },
    {
      name: "machine_learning_compute_create_or_update",
      description:
        "Creates or updates a compute; this call overwrites an existing compute and is nonrecoverable " +
        `from PUT ${COMPUTE_PATH}.`,
      method: "PUT",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_CreateOrUpdate",
      inputSchema: computeCreateSchema,
      handler: (input) =>
        run(
          computeCreateSchema,
          input,
          async (parsed): Promise<ComputeResource> =>
            client.machineLearningComputeCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              workspaceName: parsed.workspaceName,
              computeName: parsed.computeName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "machine_learning_compute_list_keys",
      description:
        "Gets secrets related to a Machine Learning compute (storage keys, service credentials) from POST " +
        `${COMPUTE_PATH}/listKeys.`,
      method: "POST",
      path: `${COMPUTE_PATH}/listKeys`,
      operationId: "MachineLearningCompute_ListKeys",
      inputSchema: computeSchemaArgs,
      handler: (input) =>
        run(
          computeSchemaArgs,
          input,
          async (parsed): Promise<ComputeSecrets> => client.machineLearningComputeListKeys(parsed)
        ),
    },
    {
      name: "workspaces_list_keys",
      description:
        "Lists all the keys associated with this workspace (storage account, app insights, container " +
        `registry password) from POST ${WORKSPACE_PATH}/listKeys.`,
      method: "POST",
      path: `${WORKSPACE_PATH}/listKeys`,
      operationId: "Workspaces_ListKeys",
      inputSchema: workspaceSchemaArgs,
      handler: (input) =>
        run(
          workspaceSchemaArgs,
          input,
          async (parsed): Promise<ListWorkspaceKeysResult> => client.workspacesListKeys(parsed)
        ),
    },
    {
      name: "workspaces_resync_keys",
      description:
        "Resyncs all the keys associated with this workspace (storage account, app insights, container " +
        `registry password) from POST ${WORKSPACE_PATH}/resyncKeys.`,
      method: "POST",
      path: `${WORKSPACE_PATH}/resyncKeys`,
      operationId: "Workspaces_ResyncKeys",
      inputSchema: workspaceSchemaArgs,
      handler: (input) =>
        run(workspaceSchemaArgs, input, async (parsed): Promise<void> => {
          await client.workspacesResyncKeys(parsed);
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
