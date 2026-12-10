import { z } from "zod";
import { MachineLearningClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group in which the workspace is located.");
const workspaceName = z.string().min(1).describe("Name of the Azure Machine Learning workspace.");
const computeName = z.string().min(1).describe("Name of the Azure Machine Learning compute.");
const location = z.string().min(1).describe("The Azure location/region name, for example eastus.");
const skipToken = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token for pagination ($skiptoken).");

const workspaceScope = { subscriptionId, resourceGroupName, workspaceName };
const computeScope = { ...workspaceScope, computeName };

const workspacePropertiesUpdateSchema = z
  .object({
    description: z.string().optional().describe("The description of this workspace."),
    friendlyName: z.string().optional().describe("The friendly name for this workspace."),
  })
  .describe("The parameters for updating the properties of a machine learning workspace.");

const workspaceUpdateSchema = z
  .object({
    properties: workspacePropertiesUpdateSchema.optional(),
    tags: z.record(z.string()).optional().describe("The resource tags for the machine learning workspace."),
  })
  .describe("The parameters for updating a machine learning workspace.");

const workspaceSchema = z
  .object({
    location: z.string().optional().describe("Specifies the location of the resource."),
    tags: z.record(z.string()).optional().describe("Contains resource tags defined as key/value pairs."),
    identity: z
      .object({
        type: z.enum(["SystemAssigned"]).optional().describe("The identity type."),
      })
      .optional(),
    properties: z
      .object({
        applicationInsights: z.string().optional().describe("ARM id of the application insights resource."),
        containerRegistry: z.string().optional().describe("ARM id of the container registry."),
        description: z.string().optional().describe("The description of this workspace."),
        discoveryUrl: z.string().optional().describe("Url for the discovery service."),
        friendlyName: z.string().optional().describe("The friendly name for this workspace."),
        keyVault: z.string().optional().describe("ARM id of the key vault."),
        storageAccount: z.string().optional().describe("ARM id of the storage account."),
      })
      .optional(),
  })
  .describe("An object that represents a machine learning workspace.");

const scaleSettingsSchema = z
  .object({
    maxNodeCount: z.number().int().describe("Max number of nodes to use."),
    minNodeCount: z.number().int().optional().describe("Min number of nodes to use."),
    nodeIdleTimeBeforeScaleDown: z.string().optional().describe("Node idle time before scaling down."),
  })
  .describe("Scale settings for an AML compute.");

const clusterUpdateSchema = z
  .object({
    properties: z
      .object({ scaleSettings: scaleSettingsSchema.optional() })
      .optional()
      .describe("The properties of an amlCompute that need to be updated."),
  })
  .describe("AmlCompute update parameters.");

const computeResourceSchema = z
  .object({
    location: z.string().optional().describe("Specifies the location of the resource."),
    tags: z.record(z.string()).optional().describe("Contains resource tags defined as key/value pairs."),
    properties: z
      .object({
        computeLocation: z.string().optional().describe("Location for the underlying compute."),
        computeType: z
          .string()
          .optional()
          .describe("The type of compute, for example AKS, AmlCompute or DataFactory."),
        description: z.string().optional().describe("The description of the Machine Learning compute."),
        resourceId: z.string().optional().describe("ARM resource id of the underlying compute."),
        properties: z
          .object({
            vmSize: z.string().optional().describe("Virtual machine size."),
            scaleSettings: scaleSettingsSchema.optional(),
          })
          .optional()
          .describe("Type specific compute properties."),
      })
      .optional(),
  })
  .describe("Machine Learning compute object wrapped into an ARM resource envelope.");

export const OperationsListInput = z.object({}).strict();
export const UsagesListInput = z
  .object({ subscriptionId, location, expandChildren: z.string().min(1).optional(), skipToken })
  .strict();
export const VirtualMachineSizesListInput = z.object({ subscriptionId, location }).strict();
export const WorkspacesListBySubscriptionInput = z.object({ subscriptionId, skipToken }).strict();
export const WorkspacesListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName, skipToken }).strict();
export const WorkspacesDeleteInput = z.object(workspaceScope).strict();
export const WorkspacesGetInput = z.object(workspaceScope).strict();
export const WorkspacesUpdateInput = z.object({ ...workspaceScope, body: workspaceUpdateSchema }).strict();
export const WorkspacesCreateOrUpdateInput = z.object({ ...workspaceScope, body: workspaceSchema }).strict();
export const MachineLearningComputeListByWorkspaceInput = z.object({ ...workspaceScope, skipToken }).strict();
export const MachineLearningComputeDeleteInput = z
  .object({
    ...computeScope,
    underlyingResourceAction: z
      .enum(["Delete", "Detach"])
      .describe("Delete the underlying compute if 'Delete', or detach it from the workspace if 'Detach'."),
  })
  .strict();
export const MachineLearningComputeGetInput = z.object(computeScope).strict();
export const MachineLearningComputeUpdateInput = z.object({ ...computeScope, body: clusterUpdateSchema }).strict();
export const MachineLearningComputeCreateOrUpdateInput = z
  .object({ ...computeScope, body: computeResourceSchema })
  .strict();
export const MachineLearningComputeListKeysInput = z.object(computeScope).strict();
export const MachineLearningComputeListNodesInput = z.object(computeScope).strict();
export const WorkspacesListKeysInput = z.object(workspaceScope).strict();
export const WorkspacesResyncKeysInput = z.object(workspaceScope).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const WORKSPACES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const COMPUTES_PATH = `${WORKSPACES_PATH}/computes`;
const COMPUTE_PATH = `${COMPUTES_PATH}/{computeName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new MachineLearningClient(options);
  return [
    {
      name: "aml_operations_list",
      description: "Lists all of the available Azure Machine Learning Workspaces REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.MachineLearningServices/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "aml_usages_list",
      description: "Gets the current usage information as well as limits for AML resources for a subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: UsagesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UsagesListInput.parse(input);
        return client.listUsages(parsed);
      },
    },
    {
      name: "aml_vm_sizes_list",
      description: "Returns the supported VM sizes in a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes",
      operationId: "VirtualMachineSizes_List",
      inputSchema: VirtualMachineSizesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualMachineSizesListInput.parse(input);
        return client.listVmSizes(parsed);
      },
    },
    {
      name: "aml_workspaces_list_by_subscription",
      description: "Lists all the available machine learning workspaces under the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces",
      operationId: "Workspaces_ListBySubscription",
      inputSchema: WorkspacesListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesListBySubscriptionInput.parse(input);
        return client.listWorkspacesBySubscription(parsed);
      },
    },
    {
      name: "aml_workspaces_list_by_resource_group",
      description: "Lists all the available machine learning workspaces under the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces",
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: WorkspacesListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesListByResourceGroupInput.parse(input);
        return client.listWorkspacesByResourceGroup(parsed);
      },
    },
    {
      name: "aml_workspaces_delete",
      description: "Deletes a machine learning workspace.",
      method: "DELETE",
      path: WORKSPACES_PATH,
      operationId: "Workspaces_Delete",
      inputSchema: WorkspacesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesDeleteInput.parse(input);
        await client.deleteWorkspace(parsed);
        return { deleted: true };
      },
    },
    {
      name: "aml_workspaces_get",
      description: "Gets the properties of the specified machine learning workspace.",
      method: "GET",
      path: WORKSPACES_PATH,
      operationId: "Workspaces_Get",
      inputSchema: WorkspacesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesGetInput.parse(input);
        return client.getWorkspace(parsed);
      },
    },
    {
      name: "aml_workspaces_update",
      description: "Updates a machine learning workspace with the specified parameters.",
      method: "PATCH",
      path: WORKSPACES_PATH,
      operationId: "Workspaces_Update",
      inputSchema: WorkspacesUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesUpdateInput.parse(input);
        return client.updateWorkspace(parsed);
      },
    },
    {
      name: "aml_workspaces_create_or_update",
      description: "Creates or updates a workspace with the specified parameters.",
      method: "PUT",
      path: WORKSPACES_PATH,
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: WorkspacesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateWorkspace(parsed);
      },
    },
    {
      name: "aml_computes_list_by_workspace",
      description: "Gets computes in the specified workspace.",
      method: "GET",
      path: COMPUTES_PATH,
      operationId: "MachineLearningCompute_ListByWorkspace",
      inputSchema: MachineLearningComputeListByWorkspaceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeListByWorkspaceInput.parse(input);
        return client.listComputes(parsed);
      },
    },
    {
      name: "aml_computes_delete",
      description: "Deletes the specified Machine Learning compute.",
      method: "DELETE",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Delete",
      inputSchema: MachineLearningComputeDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeDeleteInput.parse(input);
        await client.deleteCompute(parsed);
        return { deleted: true, underlyingResourceAction: parsed.underlyingResourceAction };
      },
    },
    {
      name: "aml_computes_get",
      description: "Gets a compute definition by its name, without returning any secrets.",
      method: "GET",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Get",
      inputSchema: MachineLearningComputeGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeGetInput.parse(input);
        return client.getCompute(parsed);
      },
    },
    {
      name: "aml_computes_update",
      description: "Updates properties of a compute. This call overwrites a compute if it exists.",
      method: "PATCH",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Update",
      inputSchema: MachineLearningComputeUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeUpdateInput.parse(input);
        return client.updateCompute(parsed);
      },
    },
    {
      name: "aml_computes_create_or_update",
      description: "Creates or updates a compute. This call overwrites a compute if it exists.",
      method: "PUT",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_CreateOrUpdate",
      inputSchema: MachineLearningComputeCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeCreateOrUpdateInput.parse(input);
        return client.createOrUpdateCompute(parsed);
      },
    },
    {
      name: "aml_computes_list_keys",
      description: "Gets secrets related to a Machine Learning compute (storage keys, service credentials).",
      method: "POST",
      path: `${COMPUTE_PATH}/listKeys`,
      operationId: "MachineLearningCompute_ListKeys",
      inputSchema: MachineLearningComputeListKeysInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeListKeysInput.parse(input);
        return client.listComputeKeys(parsed);
      },
    },
    {
      name: "aml_computes_list_nodes",
      description: "Gets the details (IP address, port) of all the compute nodes in the compute.",
      method: "POST",
      path: `${COMPUTE_PATH}/listNodes`,
      operationId: "MachineLearningCompute_ListNodes",
      inputSchema: MachineLearningComputeListNodesInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeListNodesInput.parse(input);
        return client.listComputeNodes(parsed);
      },
    },
    {
      name: "aml_workspaces_list_keys",
      description: "Lists all the keys associated with this workspace (storage, app insights, container registry).",
      method: "POST",
      path: `${WORKSPACES_PATH}/listKeys`,
      operationId: "Workspaces_ListKeys",
      inputSchema: WorkspacesListKeysInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesListKeysInput.parse(input);
        return client.listWorkspaceKeys(parsed);
      },
    },
    {
      name: "aml_workspaces_resync_keys",
      description: "Resyncs all the keys associated with this workspace.",
      method: "POST",
      path: `${WORKSPACES_PATH}/resyncKeys`,
      operationId: "Workspaces_ResyncKeys",
      inputSchema: WorkspacesResyncKeysInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesResyncKeysInput.parse(input);
        await client.resyncWorkspaceKeys(parsed);
        return { resynced: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
