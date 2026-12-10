import { z } from "zod";
import { MachineLearningClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Azure subscription identifier.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group in which the workspace is located.");
const workspaceName = z.string().min(1).describe("Name of the Azure Machine Learning workspace.");
const computeName = z.string().min(1).describe("Name of the Azure Machine Learning compute.");
const location = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "location must match ^[-\\w\\._]+$")
  .describe("The Azure location/region, for example eastus.");
const skipToken = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token for pagination ($skiptoken).");

const workspaceScope = { subscriptionId, resourceGroupName, workspaceName };
const computeScope = { ...workspaceScope, computeName };

const skuSchema = z
  .object({
    name: z.string().optional().describe("Name of the sku, for example Basic or Enterprise."),
    tier: z.string().optional().describe("Tier of the sku."),
  })
  .strict();

const workspacePropertiesSchema = z
  .object({
    applicationInsights: z.string().optional().describe("ARM id of the associated application insights."),
    containerRegistry: z.string().optional().describe("ARM id of the associated container registry."),
    description: z.string().optional().describe("The description of this workspace."),
    discoveryUrl: z.string().optional().describe("Url of the discovery service."),
    friendlyName: z.string().optional().describe("The mutable friendly name for this workspace."),
    keyVault: z.string().optional().describe("ARM id of the associated key vault."),
    storageAccount: z.string().optional().describe("ARM id of the associated storage account."),
  })
  .strict();

const workspaceCreateSchema = z
  .object({
    location: z.string().optional().describe("Azure location of the workspace."),
    tags: z.record(z.string()).optional().describe("Resource tags as key/value pairs."),
    sku: skuSchema.optional().describe("Sku of the workspace."),
    properties: workspacePropertiesSchema.optional().describe("Workspace creation properties."),
  })
  .strict();

const workspaceUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Updated resource tags."),
    sku: skuSchema.optional().describe("Updated sku."),
    properties: z
      .object({
        description: z.string().optional().describe("Updated workspace description."),
        friendlyName: z.string().optional().describe("Updated friendly name."),
      })
      .strict()
      .optional()
      .describe("Updated workspace properties."),
  })
  .strict();

const computeTypeSchema = z.enum([
  "AKS",
  "AmlCompute",
  "DataFactory",
  "VirtualMachine",
  "HDInsight",
  "Databricks",
  "DataLakeAnalytics",
]);

const computePropertiesSchema = z
  .object({
    computeType: computeTypeSchema.describe("The type of compute."),
    computeLocation: z.string().optional().describe("Location for the underlying compute."),
    description: z.string().optional().describe("Description of the compute."),
    resourceId: z.string().optional().describe("ARM resource id of the underlying compute."),
  })
  .describe("Machine Learning compute payload.");

const computeResourceSchema = z
  .object({
    location: z.string().optional().describe("Azure location of the compute."),
    tags: z.record(z.string()).optional().describe("Resource tags as key/value pairs."),
    sku: skuSchema.optional().describe("Sku of the compute."),
    properties: computePropertiesSchema.optional(),
  })
  .strict();

const computeUpdateSchema = z
  .object({
    properties: z
      .object({
        scaleSettings: z
          .object({
            maxNodeCount: z.number().int().describe("Max number of nodes to use."),
            minNodeCount: z.number().int().optional().describe("Min number of nodes to use."),
            nodeIdleTimeBeforeScaleDown: z
              .string()
              .optional()
              .describe("Node idle time before scaling down, ISO 8601 duration."),
          })
          .strict()
          .optional()
          .describe("Scale settings for AmlCompute."),
      })
      .strict()
      .optional(),
  })
  .strict();

const quotaUpdateSchema = z
  .object({
    value: z
      .array(
        z
          .object({
            id: z.string().optional().describe("Specifies the resource ID."),
            limit: z.number().int().optional().describe("The maximum permitted quota of the resource."),
            type: z.string().optional().describe("Specifies the resource type."),
            unit: z.enum(["Count"]).optional().describe("The unit of quota measurement."),
          })
          .strict()
      )
      .optional()
      .describe("The list of quotas to update."),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();
export const QuotasListInput = z.object({ subscriptionId, location }).strict();
export const QuotasUpdateInput = z
  .object({ subscriptionId, location, body: quotaUpdateSchema.describe("Quota update parameters.") })
  .strict();
export const UsagesListInput = z.object({ subscriptionId, location }).strict();
export const VirtualMachineSizesListInput = z.object({ subscriptionId, location }).strict();
export const WorkspacesListBySubscriptionInput = z.object({ subscriptionId, skipToken }).strict();
export const ListSkusInput = z.object({ subscriptionId }).strict();
export const WorkspacesListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName, skipToken })
  .strict();
export const WorkspacesDeleteInput = z.object(workspaceScope).strict();
export const WorkspacesGetInput = z.object(workspaceScope).strict();
export const WorkspacesUpdateInput = z
  .object({ ...workspaceScope, body: workspaceUpdateSchema.describe("The parameters for updating a workspace.") })
  .strict();
export const WorkspacesCreateOrUpdateInput = z
  .object({ ...workspaceScope, body: workspaceCreateSchema.describe("The parameters for creating a workspace.") })
  .strict();
export const MachineLearningComputeListByWorkspaceInput = z.object({ ...workspaceScope, skipToken }).strict();
export const MachineLearningComputeDeleteInput = z
  .object({
    ...computeScope,
    underlyingResourceAction: z
      .enum(["Delete", "Detach"])
      .describe("Delete the underlying compute, or detach it from the workspace."),
  })
  .strict();
export const MachineLearningComputeGetInput = z.object(computeScope).strict();
export const MachineLearningComputeUpdateInput = z
  .object({ ...computeScope, body: computeUpdateSchema.describe("Additional parameters for compute update.") })
  .strict();
export const MachineLearningComputeCreateOrUpdateInput = z
  .object({ ...computeScope, body: computeResourceSchema.describe("Machine Learning compute definition.") })
  .strict();
export const MachineLearningComputeListKeysInput = z.object(computeScope).strict();
export const MachineLearningComputeListNodesInput = z.object(computeScope).strict();
export const WorkspaceFeaturesListInput = z.object(workspaceScope).strict();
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

const WORKSPACE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
const COMPUTE_PATH = `${WORKSPACE_PATH}/computes/{computeName}`;
const LOCATION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}";

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new MachineLearningClient(options);
  return [
    {
      name: "machinelearning_operations_list",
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
      name: "machinelearning_quotas_list",
      description: "Gets the currently assigned workspace quotas by VM family for a location.",
      method: "GET",
      path: `${LOCATION_PATH}/Quotas`,
      operationId: "Quotas_List",
      inputSchema: QuotasListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotasListInput.parse(input);
        return client.listQuotas(parsed);
      },
    },
    {
      name: "machinelearning_quotas_update",
      description: "Update quota for each VM family in the workspace.",
      method: "POST",
      path: `${LOCATION_PATH}/updateQuotas`,
      operationId: "Quotas_Update",
      inputSchema: QuotasUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = QuotasUpdateInput.parse(input);
        return client.updateQuotas(parsed);
      },
    },
    {
      name: "machinelearning_usages_list",
      description: "Gets the current usage information and limits for AML resources in a location.",
      method: "GET",
      path: `${LOCATION_PATH}/usages`,
      operationId: "Usages_List",
      inputSchema: UsagesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = UsagesListInput.parse(input);
        return client.listUsages(parsed);
      },
    },
    {
      name: "machinelearning_vm_sizes_list",
      description: "Returns the supported VM sizes in a location.",
      method: "GET",
      path: `${LOCATION_PATH}/vmSizes`,
      operationId: "VirtualMachineSizes_List",
      inputSchema: VirtualMachineSizesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = VirtualMachineSizesListInput.parse(input);
        return client.listVmSizes(parsed);
      },
    },
    {
      name: "machinelearning_workspaces_list_by_subscription",
      description: "Lists all machine learning workspaces under the specified subscription.",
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
      name: "machinelearning_workspaces_list_skus",
      description: "Lists all skus with associated features.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces/skus",
      operationId: "ListSkus",
      inputSchema: ListSkusInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ListSkusInput.parse(input);
        return client.listSkus(parsed);
      },
    },
    {
      name: "machinelearning_workspaces_list_by_resource_group",
      description: "Lists all machine learning workspaces under the specified resource group.",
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
      name: "machinelearning_workspaces_delete",
      description: "Deletes a machine learning workspace.",
      method: "DELETE",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Delete",
      inputSchema: WorkspacesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesDeleteInput.parse(input);
        await client.deleteWorkspace(parsed);
        return { deleted: true };
      },
    },
    {
      name: "machinelearning_workspaces_get",
      description: "Gets the properties of the specified machine learning workspace.",
      method: "GET",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Get",
      inputSchema: WorkspacesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesGetInput.parse(input);
        return client.getWorkspace(parsed);
      },
    },
    {
      name: "machinelearning_workspaces_update",
      description: "Updates a machine learning workspace with the specified parameters.",
      method: "PATCH",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_Update",
      inputSchema: WorkspacesUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesUpdateInput.parse(input);
        return client.updateWorkspace(parsed);
      },
    },
    {
      name: "machinelearning_workspaces_create_or_update",
      description: "Creates or updates a workspace with the specified parameters.",
      method: "PUT",
      path: WORKSPACE_PATH,
      operationId: "Workspaces_CreateOrUpdate",
      inputSchema: WorkspacesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateWorkspace(parsed);
      },
    },
    {
      name: "machinelearning_computes_list",
      description: "Gets computes in the specified workspace.",
      method: "GET",
      path: `${WORKSPACE_PATH}/computes`,
      operationId: "MachineLearningCompute_ListByWorkspace",
      inputSchema: MachineLearningComputeListByWorkspaceInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeListByWorkspaceInput.parse(input);
        return client.listComputes(parsed);
      },
    },
    {
      name: "machinelearning_computes_delete",
      description: "Deletes the specified Machine Learning compute.",
      method: "DELETE",
      path: COMPUTE_PATH,
      operationId: "MachineLearningCompute_Delete",
      inputSchema: MachineLearningComputeDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = MachineLearningComputeDeleteInput.parse(input);
        await client.deleteCompute(parsed);
        return { deleted: true };
      },
    },
    {
      name: "machinelearning_computes_get",
      description: "Gets a compute definition by its name; secrets are not returned.",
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
      name: "machinelearning_computes_update",
      description: "Updates properties of a compute; this call overwrites the compute if it exists.",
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
      name: "machinelearning_computes_create_or_update",
      description: "Creates or updates compute; the call overwrites an existing compute.",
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
      name: "machinelearning_computes_list_keys",
      description: "Gets secrets related to Machine Learning compute (storage keys, service credentials).",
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
      name: "machinelearning_computes_list_nodes",
      description: "Gets the details (IP address, port) of all compute nodes in the compute.",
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
      name: "machinelearning_workspace_features_list",
      description: "Lists all enabled features for a workspace.",
      method: "GET",
      path: `${WORKSPACE_PATH}/features`,
      operationId: "WorkspaceFeatures_List",
      inputSchema: WorkspaceFeaturesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspaceFeaturesListInput.parse(input);
        return client.listWorkspaceFeatures(parsed);
      },
    },
    {
      name: "machinelearning_workspaces_list_keys",
      description: "Lists all the keys associated with this workspace.",
      method: "POST",
      path: `${WORKSPACE_PATH}/listKeys`,
      operationId: "Workspaces_ListKeys",
      inputSchema: WorkspacesListKeysInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = WorkspacesListKeysInput.parse(input);
        return client.listWorkspaceKeys(parsed);
      },
    },
    {
      name: "machinelearning_workspaces_resync_keys",
      description: "Resyncs all the keys associated with this workspace.",
      method: "POST",
      path: `${WORKSPACE_PATH}/resyncKeys`,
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
