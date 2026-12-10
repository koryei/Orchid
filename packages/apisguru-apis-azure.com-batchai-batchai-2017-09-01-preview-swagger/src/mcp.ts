import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type Cluster,
  type ClusterCreateParameters,
  type ClusterListResult,
  type ClusterUpdateParameters,
  type FileListResult,
  type FileServer,
  type FileServerCreateParameters,
  type FileServerListResult,
  type Job,
  type JobCreateParameters,
  type JobListResult,
  type OperationListResult,
  type RemoteLoginInformationListResult,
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

/** Semantic MCP server exposing every operation of the Batch AI API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batchai-batchai-2017-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI";
const CLUSTER_BASE = `${RG_BASE}/clusters/{clusterName}`;
const FILE_SERVER_BASE = `${RG_BASE}/fileServers/{fileServerName}`;
const JOB_BASE = `${RG_BASE}/jobs/{jobName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscriptionID for the Azure user.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._]+$/)
  .describe("Name of the resource group to which the resource belongs.");

const resourceNameSchema = (label: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(64)
    .regex(/^[-\w._]+$/)
    .describe(`The name of the ${label} within the specified resource group, 1-64 characters.`);

const clusterNameSchema = resourceNameSchema("cluster");
const fileServerNameSchema = resourceNameSchema("file server");
const jobNameSchema = resourceNameSchema("job");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-09-01-preview).");

const listOptionsSchema = {
  $filter: z.string().optional().describe("An OData $filter clause."),
  $select: z.string().optional().describe("An OData $select clause."),
  maxresults: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return."),
};

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    ...listOptionsSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
    ...listOptionsSchema,
  })
  .strict();

const clusterSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const fileServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    fileServerName: fileServerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceIdSchema = z
  .object({
    id: z.string().min(1).describe("The ID of the resource"),
  })
  .strict();

const environmentSettingSchema = z
  .object({
    name: z.string().min(1),
    value: z.string().optional(),
  })
  .strict();

const scaleSettingsSchema = z
  .object({
    autoScale: z
      .object({
        initialNodeCount: z.number().int().optional(),
        maximumNodeCount: z.number().int(),
        minimumNodeCount: z.number().int(),
      })
      .strict()
      .optional(),
    manual: z
      .object({
        nodeDeallocationOption: z.enum(["requeue", "terminate", "waitforjobcompletion", "unknown"]).optional(),
        targetNodeCount: z.number().int(),
      })
      .strict()
      .optional(),
  })
  .strict();

const userAccountSettingsSchema = z
  .object({
    adminUserName: z.string().min(1),
    adminUserPassword: z.string().optional(),
    adminUserSshPublicKey: z.string().optional(),
  })
  .strict();

const clusterBasePropertiesSchema = z
  .object({
    nodeSetup: z
      .object({
        mountVolumes: z
          .object({
            azureBlobFileSystems: z.array(z.record(z.unknown())).optional(),
            azureFileShares: z.array(z.record(z.unknown())).optional(),
            fileServers: z.array(z.record(z.unknown())).optional(),
            unmanagedFileSystems: z.array(z.record(z.unknown())).optional(),
          })
          .strict()
          .optional(),
        setupTask: z
          .object({
            commandLine: z.string().min(1),
            environmentVariables: z.array(environmentSettingSchema).optional(),
            runElevated: z.boolean().optional(),
            stdOutErrPathPrefix: z.string().min(1),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    scaleSettings: scaleSettingsSchema.optional(),
    subnet: resourceIdSchema.optional(),
    userAccountSettings: userAccountSettingsSchema,
    virtualMachineConfiguration: z
      .object({
        imageReference: z
          .object({
            offer: z.string().optional(),
            publisher: z.string().optional(),
            sku: z.string().optional(),
            version: z.string().optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    vmPriority: z.enum(["dedicated", "lowpriority"]).optional(),
    vmSize: z.string().min(1),
  })
  .strict();

const clusterCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: z
      .object({
        location: z.string().min(1),
        properties: clusterBasePropertiesSchema.optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const clusterUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    clusterName: clusterNameSchema,
    body: z
      .object({
        properties: z.object({ scaleSettings: scaleSettingsSchema.optional() }).strict().optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const fileServerCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    fileServerName: fileServerNameSchema,
    body: z
      .object({
        location: z.string().min(1),
        properties: z
          .object({
            dataDisks: z
              .object({
                cachingType: z.enum(["none", "readonly", "readwrite"]).optional(),
                diskCount: z.number().int(),
                diskSizeInGB: z.number().int(),
                storageAccountType: z.enum(["Standard_LRS", "Premium_LRS"]),
              })
              .strict(),
            sshConfiguration: z
              .object({
                publicIPsToAllow: z.array(z.string()).optional(),
                userAccountSettings: userAccountSettingsSchema,
              })
              .strict(),
            subnet: resourceIdSchema.optional(),
            vmSize: z.string().min(1),
          })
          .strict()
          .optional(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    body: z
      .object({
        location: z.string().min(1),
        properties: z
          .object({
            cluster: resourceIdSchema,
            nodeCount: z.number().int(),
            stdOutErrPathPrefix: z.string().min(1),
            cntkSettings: z.record(z.unknown()).optional(),
            tensorFlowSettings: z.record(z.unknown()).optional(),
            caffeSettings: z.record(z.unknown()).optional(),
            caffe2Settings: z.record(z.unknown()).optional(),
            chainerSettings: z.record(z.unknown()).optional(),
            customToolkitSettings: z
              .object({ commandLine: z.string().optional() })
              .strict()
              .optional(),
            containerSettings: z.record(z.unknown()).optional(),
            constraints: z.object({ maxWallClockTime: z.string().optional() }).strict().optional(),
            environmentVariables: z.array(environmentSettingSchema).optional(),
            experimentName: z.string().optional(),
            inputDirectories: z.array(z.record(z.unknown())).optional(),
            jobPreparation: z.object({ commandLine: z.string().min(1) }).strict().optional(),
            outputDirectories: z.array(z.record(z.unknown())).optional(),
            priority: z.number().int().min(-1000).max(1000).optional(),
          })
          .strict(),
        tags: z.record(z.string()).optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
  })
  .strict();

const jobOutputFilesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    jobName: jobNameSchema,
    outputdirectoryid: z
      .string()
      .min(1)
      .describe("Id of the job output directory as given by the user during Create Job."),
    linkexpiryinminutes: z.number().int().min(5).max(600).optional().describe("Download link expiry in minutes."),
    maxresults: listOptionsSchema.maxresults,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists available operations for the Microsoft.BatchAI provider.",
      method: "GET",
      path: "/providers/Microsoft.BatchAI/operations",
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "clusters_list",
      description: "Gets information about the clusters associated with the subscription.",
      method: "GET",
      path: `${SUB_BASE}/clusters`,
      operationId: "Clusters_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersList(
            parsed.subscriptionId,
            { $filter: parsed.$filter, $select: parsed.$select, maxresults: parsed.maxresults },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "file_servers_list",
      description: "Lists all file servers available under the given subscription.",
      method: "GET",
      path: `${SUB_BASE}/fileServers`,
      operationId: "FileServers_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<FileServerListResult> =>
          client.fileServersList(
            parsed.subscriptionId,
            { $filter: parsed.$filter, $select: parsed.$select, maxresults: parsed.maxresults },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_list",
      description: "Gets information about the jobs associated with the subscription.",
      method: "GET",
      path: `${SUB_BASE}/jobs`,
      operationId: "Jobs_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<JobListResult> =>
          client.jobsList(
            parsed.subscriptionId,
            { $filter: parsed.$filter, $select: parsed.$select, maxresults: parsed.maxresults },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_list_by_resource_group",
      description: "Gets information about the clusters within the specified resource group.",
      method: "GET",
      path: `${RG_BASE}/clusters`,
      operationId: "Clusters_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ClusterListResult> =>
          client.clustersListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { $filter: parsed.$filter, $select: parsed.$select, maxresults: parsed.maxresults },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_delete",
      description: "Deletes a Cluster (long running operation).",
      method: "DELETE",
      path: CLUSTER_BASE,
      operationId: "Clusters_Delete",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<void> =>
          client.clustersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_get",
      description: "Gets information about the specified Cluster.",
      method: "GET",
      path: CLUSTER_BASE,
      operationId: "Clusters_Get",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_update",
      description: "Updates the properties of a given cluster.",
      method: "PATCH",
      path: CLUSTER_BASE,
      operationId: "Clusters_Update",
      inputSchema: clusterUpdateSchema,
      handler: (input) =>
        run(clusterUpdateSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            parsed.body as ClusterUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_create",
      description: "Adds a cluster, a collection of compute nodes shared by multiple jobs (long running operation).",
      method: "PUT",
      path: CLUSTER_BASE,
      operationId: "Clusters_Create",
      inputSchema: clusterCreateSchema,
      handler: (input) =>
        run(clusterCreateSchema, input, async (parsed): Promise<Cluster> =>
          client.clustersCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            parsed.body as ClusterCreateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "clusters_list_remote_login_information",
      description: "Gets the IP address and port of all compute nodes in the cluster.",
      method: "POST",
      path: `${CLUSTER_BASE}/listRemoteLoginInformation`,
      operationId: "Clusters_ListRemoteLoginInformation",
      inputSchema: clusterSchema,
      handler: (input) =>
        run(clusterSchema, input, async (parsed): Promise<RemoteLoginInformationListResult> =>
          client.clustersListRemoteLoginInformation(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              clusterName: parsed.clusterName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "file_servers_list_by_resource_group",
      description: "Gets a formatted list of file servers and their properties in the resource group.",
      method: "GET",
      path: `${RG_BASE}/fileServers`,
      operationId: "FileServers_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<FileServerListResult> =>
          client.fileServersListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { $filter: parsed.$filter, $select: parsed.$select, maxresults: parsed.maxresults },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "file_servers_delete",
      description: "Deletes a file server (long running operation).",
      method: "DELETE",
      path: FILE_SERVER_BASE,
      operationId: "FileServers_Delete",
      inputSchema: fileServerSchema,
      handler: (input) =>
        run(fileServerSchema, input, async (parsed): Promise<void> =>
          client.fileServersDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              fileServerName: parsed.fileServerName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "file_servers_get",
      description: "Gets information about the specified file server.",
      method: "GET",
      path: FILE_SERVER_BASE,
      operationId: "FileServers_Get",
      inputSchema: fileServerSchema,
      handler: (input) =>
        run(fileServerSchema, input, async (parsed): Promise<FileServer> =>
          client.fileServersGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              fileServerName: parsed.fileServerName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "file_servers_create",
      description: "Creates a file server (long running operation).",
      method: "PUT",
      path: FILE_SERVER_BASE,
      operationId: "FileServers_Create",
      inputSchema: fileServerCreateSchema,
      handler: (input) =>
        run(fileServerCreateSchema, input, async (parsed): Promise<FileServer> =>
          client.fileServersCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              fileServerName: parsed.fileServerName,
            },
            parsed.body as FileServerCreateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_list_by_resource_group",
      description: "Gets information about the jobs within the specified resource group.",
      method: "GET",
      path: `${RG_BASE}/jobs`,
      operationId: "Jobs_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<JobListResult> =>
          client.jobsListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { $filter: parsed.$filter, $select: parsed.$select, maxresults: parsed.maxresults },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_delete",
      description: "Deletes the specified job (long running operation).",
      method: "DELETE",
      path: JOB_BASE,
      operationId: "Jobs_Delete",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<void> =>
          client.jobsDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_get",
      description: "Gets information about the specified job.",
      method: "GET",
      path: JOB_BASE,
      operationId: "Jobs_Get",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<Job> =>
          client.jobsGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_create",
      description: "Adds a job that gets executed on a cluster (long running operation).",
      method: "PUT",
      path: JOB_BASE,
      operationId: "Jobs_Create",
      inputSchema: jobCreateSchema,
      handler: (input) =>
        run(jobCreateSchema, input, async (parsed): Promise<Job> =>
          client.jobsCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
            },
            parsed.body as JobCreateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_list_output_files",
      description: "Lists all files inside the given output directory of a job.",
      method: "POST",
      path: `${JOB_BASE}/listOutputFiles`,
      operationId: "Jobs_ListOutputFiles",
      inputSchema: jobOutputFilesSchema,
      handler: (input) =>
        run(jobOutputFilesSchema, input, async (parsed): Promise<FileListResult> =>
          client.jobsListOutputFiles(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
            },
            {
              outputdirectoryid: parsed.outputdirectoryid,
              linkexpiryinminutes: parsed.linkexpiryinminutes,
              maxresults: parsed.maxresults,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_list_remote_login_information",
      description: "Gets the IP address and port information of all compute nodes used for job execution.",
      method: "POST",
      path: `${JOB_BASE}/listRemoteLoginInformation`,
      operationId: "Jobs_ListRemoteLoginInformation",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<RemoteLoginInformationListResult> =>
          client.jobsListRemoteLoginInformation(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "jobs_terminate",
      description: "Terminates a job (long running operation).",
      method: "POST",
      path: `${JOB_BASE}/terminate`,
      operationId: "Jobs_Terminate",
      inputSchema: jobSchema,
      handler: (input) =>
        run(jobSchema, input, async (parsed): Promise<void> =>
          client.jobsTerminate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              jobName: parsed.jobName,
            },
            { apiVersion: parsed.apiVersion }
          )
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
