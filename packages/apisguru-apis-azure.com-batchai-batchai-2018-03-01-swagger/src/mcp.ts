import { z } from "zod";
import { BatchAIClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The subscriptionID for the Azure user.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group to which the resource belongs.");
const clusterName = z.string().min(1).max(64).describe("The name of the cluster within the resource group.");
const fileServerName = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the file server within the resource group.");
const jobName = z.string().min(1).max(64).describe("The name of the job within the resource group.");
const location = z.string().min(1).describe("The location for which resource usage is queried.");
const filter = z.string().min(1).optional().describe("An OData $filter clause.");
const select = z.string().min(1).optional().describe("An OData $select clause.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("The maximum number of items to return in the response.");

const tags = z.record(z.string()).optional().describe("The user specified tags associated with the resource.");

const resourceIdSchema = z
  .object({ id: z.string().min(1).describe("The ID of the resource") })
  .strict()
  .describe("Represents a resource ID.");

const userAccountSettingsSchema = z
  .object({
    adminUserName: z.string().min(1).describe("Specifies the name of the administrator account."),
    adminUserPassword: z.string().optional().describe("Admin user Password (linux only)."),
    adminUserSshPublicKey: z.string().optional().describe("SSH public keys used to authenticate with linux based VMs."),
  })
  .strict();

const imageReferenceSchema = z
  .object({
    publisher: z.string().min(1),
    offer: z.string().min(1),
    sku: z.string().min(1),
    version: z.string().optional(),
    virtualMachineImageId: z.string().optional(),
  })
  .strict();

const virtualMachineConfigurationSchema = z
  .object({ imageReference: imageReferenceSchema.optional() })
  .strict();

const autoScaleSettingsSchema = z
  .object({
    minimumNodeCount: z.number().int(),
    maximumNodeCount: z.number().int(),
    initialNodeCount: z.number().int().optional(),
  })
  .strict();

const manualScaleSettingsSchema = z
  .object({
    targetNodeCount: z.number().int(),
    nodeDeallocationOption: z.enum(["requeue", "terminate", "waitforjobcompletion", "unknown"]).optional(),
  })
  .strict();

const scaleSettingsSchema = z
  .object({
    manual: manualScaleSettingsSchema.optional(),
    autoScale: autoScaleSettingsSchema.optional(),
  })
  .strict();

const clusterBasePropertiesSchema = z
  .object({
    vmSize: z.string().min(1).describe("The size of the virtual machines in the cluster."),
    userAccountSettings: userAccountSettingsSchema,
    vmPriority: z.enum(["dedicated", "lowpriority"]).optional(),
    scaleSettings: scaleSettingsSchema.optional(),
    virtualMachineConfiguration: virtualMachineConfigurationSchema.optional(),
    subnet: resourceIdSchema.optional(),
    nodeSetup: z.record(z.unknown()).optional(),
  })
  .strict();

const clusterCreateParametersSchema = z
  .object({
    location: z.string().min(1).describe("The region in which to create the cluster."),
    tags,
    properties: clusterBasePropertiesSchema.optional(),
  })
  .strict();

const clusterUpdateParametersSchema = z
  .object({
    tags,
    properties: z.object({ scaleSettings: scaleSettingsSchema.optional() }).strict().optional(),
  })
  .strict();

const dataDisksSchema = z
  .object({
    diskSizeInGB: z.number().int(),
    diskCount: z.number().int(),
    storageAccountType: z.enum(["Standard_LRS", "Premium_LRS"]),
    cachingType: z.enum(["none", "readonly", "readwrite"]).optional(),
  })
  .strict();

const sshConfigurationSchema = z
  .object({
    userAccountSettings: userAccountSettingsSchema,
    publicIPsToAllow: z.array(z.string()).optional(),
  })
  .strict();

const fileServerCreateParametersSchema = z
  .object({
    location: z.string().min(1).describe("The region in which to create the File Server."),
    tags,
    properties: z
      .object({
        vmSize: z.string().min(1),
        sshConfiguration: sshConfigurationSchema,
        dataDisks: dataDisksSchema,
        subnet: resourceIdSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const environmentVariableSchema = z
  .object({ name: z.string().min(1), value: z.string() })
  .strict();

const secretVariableSchema = z
  .object({
    name: z.string().min(1),
    value: z.string().optional(),
    valueSecretReference: z.record(z.unknown()).optional(),
  })
  .strict();

const inputDirectorySchema = z.object({ id: z.string().min(1), path: z.string().min(1) }).strict();

const outputDirectorySchema = z
  .object({
    id: z.string().min(1),
    pathPrefix: z.string().min(1),
    pathSuffix: z.string().optional(),
    type: z.enum(["model", "logs", "summary", "custom"]).optional(),
    createNew: z.boolean().optional(),
  })
  .strict();

const jobBasePropertiesSchema = z
  .object({
    cluster: resourceIdSchema,
    nodeCount: z.number().int(),
    stdOutErrPathPrefix: z.string().min(1),
    priority: z.number().int().min(-1000).max(1000).optional(),
    constraints: z.object({ maxWallClockTime: z.string().optional() }).strict().optional(),
    experimentName: z.string().optional(),
    inputDirectories: z.array(inputDirectorySchema).optional(),
    outputDirectories: z.array(outputDirectorySchema).optional(),
    environmentVariables: z.array(environmentVariableSchema).optional(),
    secrets: z.array(secretVariableSchema).optional(),
    containerSettings: z.record(z.unknown()).optional(),
    customToolkitSettings: z.object({ commandLine: z.string().optional() }).strict().optional(),
    mountVolumes: z.record(z.unknown()).optional(),
    jobPreparation: z.object({ commandLine: z.string().min(1) }).strict().optional(),
    caffeSettings: z.record(z.unknown()).optional(),
    caffe2Settings: z.record(z.unknown()).optional(),
    chainerSettings: z.record(z.unknown()).optional(),
    cntkSettings: z.record(z.unknown()).optional(),
    pyTorchSettings: z.record(z.unknown()).optional(),
    tensorFlowSettings: z.record(z.unknown()).optional(),
  })
  .strict();

const jobCreateParametersSchema = z
  .object({
    location: z.string().min(1).describe("The region in which to create the job."),
    tags,
    properties: jobBasePropertiesSchema.optional(),
  })
  .strict();

export const OperationsListInput = z.object({}).strict();
export const ClustersListInput = z.object({ subscriptionId, filter, select, maxResults }).strict();
export const FileServersListInput = z.object({ subscriptionId, filter, select, maxResults }).strict();
export const JobsListInput = z.object({ subscriptionId, filter, select, maxResults }).strict();
export const UsageListInput = z.object({ subscriptionId, location }).strict();
export const ClustersListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName, filter, select, maxResults })
  .strict();
export const ClustersDeleteInput = z.object({ subscriptionId, resourceGroupName, clusterName }).strict();
export const ClustersGetInput = z.object({ subscriptionId, resourceGroupName, clusterName }).strict();
export const ClustersUpdateInput = z
  .object({ subscriptionId, resourceGroupName, clusterName, body: clusterUpdateParametersSchema })
  .strict();
export const ClustersCreateInput = z
  .object({ subscriptionId, resourceGroupName, clusterName, body: clusterCreateParametersSchema })
  .strict();
export const ClustersListRemoteLoginInformationInput = z
  .object({ subscriptionId, resourceGroupName, clusterName })
  .strict();
export const FileServersListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName, filter, select, maxResults })
  .strict();
export const FileServersDeleteInput = z.object({ subscriptionId, resourceGroupName, fileServerName }).strict();
export const FileServersGetInput = z.object({ subscriptionId, resourceGroupName, fileServerName }).strict();
export const FileServersCreateInput = z
  .object({ subscriptionId, resourceGroupName, fileServerName, body: fileServerCreateParametersSchema })
  .strict();
export const JobsListByResourceGroupInput = z
  .object({ subscriptionId, resourceGroupName, filter, select, maxResults })
  .strict();
export const JobsDeleteInput = z.object({ subscriptionId, resourceGroupName, jobName }).strict();
export const JobsGetInput = z.object({ subscriptionId, resourceGroupName, jobName }).strict();
export const JobsCreateInput = z
  .object({ subscriptionId, resourceGroupName, jobName, body: jobCreateParametersSchema })
  .strict();
export const JobsListOutputFilesInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    jobName,
    outputdirectoryid: z.string().min(1).describe("Id of the job output directory."),
    directory: z.string().optional().describe("The path to the directory."),
    linkexpiryinminutes: z.number().int().min(5).max(600).optional(),
    maxResults,
  })
  .strict();
export const JobsListRemoteLoginInformationInput = z
  .object({ subscriptionId, resourceGroupName, jobName })
  .strict();
export const JobsTerminateInput = z.object({ subscriptionId, resourceGroupName, jobName }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new BatchAIClient(options);
  return [
    {
      name: "batchai_operations_list",
      description: "Lists available operations for the Microsoft.BatchAI provider.",
      method: "GET",
      path: "/providers/Microsoft.BatchAI/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "batchai_clusters_list",
      description: "Gets information about the Clusters associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters",
      operationId: "Clusters_List",
      inputSchema: ClustersListInput,
      handler: async (input: unknown): Promise<unknown> => client.listClusters(ClustersListInput.parse(input)),
    },
    {
      name: "batchai_file_servers_list",
      description: "Lists all the file servers available under the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/fileServers",
      operationId: "FileServers_List",
      inputSchema: FileServersListInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listFileServers(FileServersListInput.parse(input)),
    },
    {
      name: "batchai_jobs_list",
      description: "Gets information about the jobs associated with the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/jobs",
      operationId: "Jobs_List",
      inputSchema: JobsListInput,
      handler: async (input: unknown): Promise<unknown> => client.listJobs(JobsListInput.parse(input)),
    },
    {
      name: "batchai_usage_list",
      description:
        "Gets the current usage information as well as limits for Batch AI resources for the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages",
      operationId: "Usage_List",
      inputSchema: UsageListInput,
      handler: async (input: unknown): Promise<unknown> => client.listUsages(UsageListInput.parse(input)),
    },
    {
      name: "batchai_clusters_list_by_resource_group",
      description: "Gets information about the Clusters associated within the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters",
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: ClustersListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listClustersByResourceGroup(ClustersListByResourceGroupInput.parse(input)),
    },
    {
      name: "batchai_clusters_delete",
      description: "Deletes a Cluster.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
      operationId: "Clusters_Delete",
      inputSchema: ClustersDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.deleteCluster(ClustersDeleteInput.parse(input));
        return { deleted: true };
      },
    },
    {
      name: "batchai_clusters_get",
      description: "Gets information about the specified Cluster.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
      operationId: "Clusters_Get",
      inputSchema: ClustersGetInput,
      handler: async (input: unknown): Promise<unknown> => client.getCluster(ClustersGetInput.parse(input)),
    },
    {
      name: "batchai_clusters_update",
      description: "Update the properties of a given cluster.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
      operationId: "Clusters_Update",
      inputSchema: ClustersUpdateInput,
      handler: async (input: unknown): Promise<unknown> => client.updateCluster(ClustersUpdateInput.parse(input)),
    },
    {
      name: "batchai_clusters_create",
      description:
        "Adds a cluster. A cluster is a collection of compute nodes. Multiple jobs can be run on the same cluster.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}",
      operationId: "Clusters_Create",
      inputSchema: ClustersCreateInput,
      handler: async (input: unknown): Promise<unknown> => client.createCluster(ClustersCreateInput.parse(input)),
    },
    {
      name: "batchai_clusters_list_remote_login_information",
      description: "Get the IP address, port of all the compute nodes in the cluster.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}/listRemoteLoginInformation",
      operationId: "Clusters_ListRemoteLoginInformation",
      inputSchema: ClustersListRemoteLoginInformationInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listClusterRemoteLoginInformation(ClustersListRemoteLoginInformationInput.parse(input)),
    },
    {
      name: "batchai_file_servers_list_by_resource_group",
      description:
        "Gets a formatted list of file servers and their properties associated within the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers",
      operationId: "FileServers_ListByResourceGroup",
      inputSchema: FileServersListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listFileServersByResourceGroup(FileServersListByResourceGroupInput.parse(input)),
    },
    {
      name: "batchai_file_servers_delete",
      description: "Delete a file Server.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
      operationId: "FileServers_Delete",
      inputSchema: FileServersDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.deleteFileServer(FileServersDeleteInput.parse(input));
        return { deleted: true };
      },
    },
    {
      name: "batchai_file_servers_get",
      description: "Gets information about the specified file server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
      operationId: "FileServers_Get",
      inputSchema: FileServersGetInput,
      handler: async (input: unknown): Promise<unknown> => client.getFileServer(FileServersGetInput.parse(input)),
    },
    {
      name: "batchai_file_servers_create",
      description: "Creates a file server.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/fileServers/{fileServerName}",
      operationId: "FileServers_Create",
      inputSchema: FileServersCreateInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.createFileServer(FileServersCreateInput.parse(input)),
    },
    {
      name: "batchai_jobs_list_by_resource_group",
      description: "Gets information about the Batch AI jobs associated within the specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs",
      operationId: "Jobs_ListByResourceGroup",
      inputSchema: JobsListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listJobsByResourceGroup(JobsListByResourceGroupInput.parse(input)),
    },
    {
      name: "batchai_jobs_delete",
      description: "Deletes the specified Batch AI job.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
      operationId: "Jobs_Delete",
      inputSchema: JobsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.deleteJob(JobsDeleteInput.parse(input));
        return { deleted: true };
      },
    },
    {
      name: "batchai_jobs_get",
      description: "Gets information about the specified Batch AI job.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
      operationId: "Jobs_Get",
      inputSchema: JobsGetInput,
      handler: async (input: unknown): Promise<unknown> => client.getJob(JobsGetInput.parse(input)),
    },
    {
      name: "batchai_jobs_create",
      description: "Adds a Job that gets executed on a cluster.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}",
      operationId: "Jobs_Create",
      inputSchema: JobsCreateInput,
      handler: async (input: unknown): Promise<unknown> => client.createJob(JobsCreateInput.parse(input)),
    },
    {
      name: "batchai_jobs_list_output_files",
      description:
        "List all directories and files inside the given directory of the output directory (Only if the output directory is on Azure File Share or Azure Storage container).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listOutputFiles",
      operationId: "Jobs_ListOutputFiles",
      inputSchema: JobsListOutputFilesInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listOutputFiles(JobsListOutputFilesInput.parse(input)),
    },
    {
      name: "batchai_jobs_list_remote_login_information",
      description:
        "Gets the IP address and port information of all the compute nodes which are used for job execution.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/listRemoteLoginInformation",
      operationId: "Jobs_ListRemoteLoginInformation",
      inputSchema: JobsListRemoteLoginInformationInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listJobRemoteLoginInformation(JobsListRemoteLoginInformationInput.parse(input)),
    },
    {
      name: "batchai_jobs_terminate",
      description: "Terminates a job.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/terminate",
      operationId: "Jobs_Terminate",
      inputSchema: JobsTerminateInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.terminateJob(JobsTerminateInput.parse(input));
        return { terminated: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
