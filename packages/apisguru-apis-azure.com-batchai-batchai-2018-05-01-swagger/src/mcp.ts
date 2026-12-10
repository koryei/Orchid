import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Batch AI API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batchai-batchai-2018-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const WORKSPACES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/workspaces";
const WORKSPACE = `${WORKSPACES}/{workspaceName}`;
const CLUSTER = `${WORKSPACE}/clusters/{clusterName}`;
const EXPERIMENT = `${WORKSPACE}/experiments/{experimentName}`;
const JOB = `${EXPERIMENT}/jobs/{jobName}`;
const FILE_SERVER = `${WORKSPACE}/fileServers/{fileServerName}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; falls back to the client configuration when omitted");
const resourceGroupName = z
  .string()
  .min(1)
  .regex(/^[-\w._]+$/, "Resource group names may only contain letters, digits, -, _, .")
  .describe("Name of the resource group to which the resource belongs");
const workspaceName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w_]+$/, "Workspace names may only contain letters, digits, - and _")
  .describe("The name of the workspace");
const clusterName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w_]+$/, "Cluster names may only contain letters, digits, - and _")
  .describe("The name of the cluster within the workspace");
const experimentName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w_]+$/, "Experiment names may only contain letters, digits, - and _")
  .describe("The name of the experiment within the workspace");
const jobName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w_]+$/, "Job names may only contain letters, digits, - and _")
  .describe("The name of the job within the experiment");
const fileServerName = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w_]+$/, "File server names may only contain letters, digits, - and _")
  .describe("The name of the file server within the workspace");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("The maximum number of items to return in the response (1-1000)");

const workspaceScope = { subscriptionId, resourceGroupName, workspaceName };
const clusterScope = { ...workspaceScope, clusterName };
const experimentScope = { ...workspaceScope, experimentName };
const jobScope = { ...experimentScope, jobName };
const fileServerScope = { ...workspaceScope, fileServerName };

const userAccountSettings = z
  .object({
    adminUserName: z.string().min(1).describe("Name of the administrator user account used to SSH to nodes"),
    adminUserSshPublicKey: z.string().optional().describe("SSH public key of the administrator"),
    adminUserPassword: z.string().optional().describe("Password of the administrator"),
  })
  .strict();

const scaleSettings = z
  .object({
    manual: z
      .object({
        targetNodeCount: z.number().int().min(0).describe("The desired number of compute nodes"),
        nodeDeallocationOption: z
          .enum(["requeue", "terminate", "waitforjobcompletion"])
          .optional()
          .describe("What to do with running jobs when nodes are removed"),
      })
      .strict()
      .optional(),
    autoScale: z
      .object({
        minimumNodeCount: z.number().int().min(0),
        maximumNodeCount: z.number().int().min(0),
        initialNodeCount: z.number().int().min(0).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();
const subscriptionListSchema = z.object({ subscriptionId, maxResults }).strict();
const workspaceListSchema = z.object({ ...workspaceScope, maxResults }).strict();
const experimentListSchema = z.object({ ...workspaceScope, maxResults }).strict();
const jobListSchema = z.object({ ...experimentScope, maxResults }).strict();
const workspaceSchema = z.object(workspaceScope).strict();
const clusterSchema = z.object(clusterScope).strict();
const experimentSchema = z.object(experimentScope).strict();
const jobSchema = z.object(jobScope).strict();
const fileServerSchema = z.object(fileServerScope).strict();

const usagesSchema = z
  .object({
    subscriptionId,
    location: z
      .string()
      .min(1)
      .regex(/^[-\w._]+$/, "Location may only contain letters, digits, -, _, .")
      .describe("The Azure location for which resource usage is queried, e.g. eastus"),
  })
  .strict();

const workspaceUpdateSchema = z
  .object({
    ...workspaceScope,
    tags: z.record(z.string()).optional().describe("The user specified tags associated with the workspace"),
  })
  .strict();

const workspaceCreateSchema = z
  .object({
    ...workspaceScope,
    location: z.string().min(1).describe("The region in which to create the workspace"),
    tags: z.record(z.string()).optional().describe("The user specified tags associated with the workspace"),
  })
  .strict();

const clusterUpdateSchema = z
  .object({
    ...clusterScope,
    properties: z
      .object({ scaleSettings: scaleSettings.describe("Scale settings for the cluster") })
      .strict()
      .describe("The properties of the cluster that need to be updated"),
  })
  .strict();

const clusterCreateSchema = z
  .object({
    ...clusterScope,
    properties: z
      .object({
        vmSize: z.string().min(1).describe("The size of the virtual machines in the cluster"),
        vmPriority: z.enum(["dedicated", "lowpriority"]).optional().describe("VM priority"),
        userAccountSettings: userAccountSettings.describe("Settings for the user account created on each node"),
        subnet: z.object({ id: z.string().min(1) }).strict().optional().describe("Subnet resource id"),
        scaleSettings: scaleSettings.optional(),
      })
      .strict()
      .describe("The properties of the cluster to create"),
  })
  .strict();

const jobParamsSchema = z
  .object({
    cluster: z.string().min(1).describe("Resource id of the cluster the job runs on"),
    nodeCount: z.number().int().min(1).describe("Number of compute nodes to run the job on"),
    stdOutErrPathPrefix: z.string().min(1).describe("Path prefix for stdout, stderr and execution log"),
    containerSettings: z
      .object({
        imageSourceRegistry: z
          .object({
            image: z.string().min(1).describe("Docker image name"),
            serverUrl: z.string().optional().describe("Docker registry URL"),
          })
          .strict(),
        shmSize: z.string().optional().describe("Size of /dev/shm"),
      })
      .strict()
      .optional(),
    customToolkitSettings: z
      .object({ commandLine: z.string().optional() })
      .strict()
      .optional()
      .describe("Custom toolkit settings"),
    environmentVariables: z.array(z.object({ name: z.string().min(1), value: z.string() }).strict()).optional(),
    inputDirectories: z.array(z.object({ id: z.string().min(1), path: z.string().min(1) }).strict()).optional(),
    outputDirectories: z
      .array(
        z
          .object({
            id: z.string().min(1),
            pathPrefix: z.string().min(1),
            pathSuffix: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    schedulingPriority: z.enum(["low", "normal", "high"]).optional(),
  })
  .strict();

const jobCreateSchema = z.object({ ...jobScope, properties: jobParamsSchema }).strict();

const fileServerCreateSchema = z
  .object({
    ...fileServerScope,
    properties: z
      .object({
        vmSize: z.string().min(1).describe("The size of the virtual machine for the file server"),
        sshConfiguration: z
          .object({
            publicIPsToAllow: z.array(z.string()).optional(),
            userAccountSettings: userAccountSettings,
          })
          .strict()
          .describe("SSH configuration of the file server"),
        dataDisks: z
          .object({
            diskSizeInGB: z.number().int().min(1),
            diskCount: z.number().int().min(1),
            storageAccountType: z.enum(["Standard_LRS", "Premium_LRS"]),
            cachingType: z.enum(["none", "readonly", "readwrite"]).optional(),
          })
          .strict()
          .describe("Data disk configuration"),
        subnet: z.object({ id: z.string().min(1) }).strict().optional(),
      })
      .strict()
      .describe("The properties of the file server to create"),
  })
  .strict();

const listOutputFilesSchema = z
  .object({
    ...jobScope,
    outputDirectoryId: z
      .string()
      .min(1)
      .describe("Id of the job output directory given by the user during job creation"),
    directory: z.string().optional().describe("The path to the directory, defaults to '.'"),
    linkExpiryInMinutes: z
      .number()
      .int()
      .min(5)
      .max(600)
      .optional()
      .describe("Minutes after which the download links expire (5-600, default 60)"),
    maxResults,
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

function defineTool<Schema extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (input: z.infer<Schema>) => Promise<unknown>;
}): McpTool<Schema> {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = config.inputSchema.safeParse(input);
      if (!parsed.success) {
        return {
          content: [
            {
              type: "text",
              text: parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
                .join("; "),
            },
          ],
          isError: true,
        };
      }
      try {
        return textResult(await config.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: readonly McpTool[] = [
    defineTool({
      name: "operations_list",
      description: "Lists available operations for the Microsoft.BatchAI resource provider.",
      method: "GET",
      path: "/providers/Microsoft.BatchAI/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      execute: () => client.operationsList(),
    }),
    defineTool({
      name: "usages_list",
      description: "Gets current usage information and limits for Batch AI resources for a subscription in a location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages",
      operationId: "Usages_List",
      inputSchema: usagesSchema,
      execute: (input) => client.usagesList(input),
    }),
    defineTool({
      name: "workspaces_list",
      description: "Gets a list of Workspaces associated with the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/workspaces",
      operationId: "Workspaces_List",
      inputSchema: subscriptionListSchema,
      execute: (input) => client.workspacesList(input),
    }),
    defineTool({
      name: "workspaces_list_by_resource_group",
      description: "Gets a list of Workspaces within the specified resource group.",
      method: "GET",
      path: WORKSPACES,
      operationId: "Workspaces_ListByResourceGroup",
      inputSchema: z.object({ subscriptionId, resourceGroupName, maxResults }).strict(),
      execute: (input) => client.workspacesListByResourceGroup(input),
    }),
    defineTool({
      name: "workspaces_delete",
      description: "Deletes a Workspace.",
      method: "DELETE",
      path: WORKSPACE,
      operationId: "Workspaces_Delete",
      inputSchema: workspaceSchema,
      execute: (input) => client.workspacesDelete(input),
    }),
    defineTool({
      name: "workspaces_get",
      description: "Gets information about a Workspace.",
      method: "GET",
      path: WORKSPACE,
      operationId: "Workspaces_Get",
      inputSchema: workspaceSchema,
      execute: (input) => client.workspacesGet(input),
    }),
    defineTool({
      name: "workspaces_update",
      description: "Updates properties (tags) of a Workspace.",
      method: "PATCH",
      path: WORKSPACE,
      operationId: "Workspaces_Update",
      inputSchema: workspaceUpdateSchema,
      execute: (input) =>
        client.workspacesUpdate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          workspaceName: input.workspaceName,
          body: { tags: input.tags },
        }),
    }),
    defineTool({
      name: "workspaces_create",
      description: "Creates a Workspace.",
      method: "PUT",
      path: WORKSPACE,
      operationId: "Workspaces_Create",
      inputSchema: workspaceCreateSchema,
      execute: (input) =>
        client.workspacesCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          workspaceName: input.workspaceName,
          body: { location: input.location, tags: input.tags },
        }),
    }),
    defineTool({
      name: "clusters_list_by_workspace",
      description: "Gets information about Clusters associated with the given Workspace.",
      method: "GET",
      path: `${WORKSPACE}/clusters`,
      operationId: "Clusters_ListByWorkspace",
      inputSchema: workspaceListSchema,
      execute: (input) => client.clustersListByWorkspace(input),
    }),
    defineTool({
      name: "clusters_delete",
      description: "Deletes a Cluster.",
      method: "DELETE",
      path: CLUSTER,
      operationId: "Clusters_Delete",
      inputSchema: clusterSchema,
      execute: (input) => client.clustersDelete(input),
    }),
    defineTool({
      name: "clusters_get",
      description: "Gets information about a Cluster.",
      method: "GET",
      path: CLUSTER,
      operationId: "Clusters_Get",
      inputSchema: clusterSchema,
      execute: (input) => client.clustersGet(input),
    }),
    defineTool({
      name: "clusters_update",
      description: "Updates properties (scale settings) of a Cluster.",
      method: "PATCH",
      path: CLUSTER,
      operationId: "Clusters_Update",
      inputSchema: clusterUpdateSchema,
      execute: (input) =>
        client.clustersUpdate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          workspaceName: input.workspaceName,
          clusterName: input.clusterName,
          body: { properties: input.properties } as JsonObject,
        }),
    }),
    defineTool({
      name: "clusters_create",
      description: "Creates a Cluster in the given Workspace.",
      method: "PUT",
      path: CLUSTER,
      operationId: "Clusters_Create",
      inputSchema: clusterCreateSchema,
      execute: (input) =>
        client.clustersCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          workspaceName: input.workspaceName,
          clusterName: input.clusterName,
          body: { properties: input.properties } as JsonObject,
        }),
    }),
    defineTool({
      name: "clusters_list_remote_login_information",
      description: "Get the IP address and port of all the compute nodes in the Cluster.",
      method: "POST",
      path: `${CLUSTER}/listRemoteLoginInformation`,
      operationId: "Clusters_ListRemoteLoginInformation",
      inputSchema: clusterSchema,
      execute: (input) => client.clustersListRemoteLoginInformation(input),
    }),
    defineTool({
      name: "experiments_list_by_workspace",
      description: "Gets a list of Experiments within the specified Workspace.",
      method: "GET",
      path: `${WORKSPACE}/experiments`,
      operationId: "Experiments_ListByWorkspace",
      inputSchema: experimentListSchema,
      execute: (input) => client.experimentsListByWorkspace(input),
    }),
    defineTool({
      name: "experiments_delete",
      description: "Deletes an Experiment.",
      method: "DELETE",
      path: EXPERIMENT,
      operationId: "Experiments_Delete",
      inputSchema: experimentSchema,
      execute: (input) => client.experimentsDelete(input),
    }),
    defineTool({
      name: "experiments_get",
      description: "Gets information about an Experiment.",
      method: "GET",
      path: EXPERIMENT,
      operationId: "Experiments_Get",
      inputSchema: experimentSchema,
      execute: (input) => client.experimentsGet(input),
    }),
    defineTool({
      name: "experiments_create",
      description: "Creates an Experiment.",
      method: "PUT",
      path: EXPERIMENT,
      operationId: "Experiments_Create",
      inputSchema: experimentSchema,
      execute: (input) => client.experimentsCreate(input),
    }),
    defineTool({
      name: "jobs_list_by_experiment",
      description: "Gets a list of Jobs within the specified Experiment.",
      method: "GET",
      path: `${EXPERIMENT}/jobs`,
      operationId: "Jobs_ListByExperiment",
      inputSchema: jobListSchema,
      execute: (input) => client.jobsListByExperiment(input),
    }),
    defineTool({
      name: "jobs_delete",
      description: "Deletes a Job.",
      method: "DELETE",
      path: JOB,
      operationId: "Jobs_Delete",
      inputSchema: jobSchema,
      execute: (input) => client.jobsDelete(input),
    }),
    defineTool({
      name: "jobs_get",
      description: "Gets information about a Job.",
      method: "GET",
      path: JOB,
      operationId: "Jobs_Get",
      inputSchema: jobSchema,
      execute: (input) => client.jobsGet(input),
    }),
    defineTool({
      name: "jobs_create",
      description: "Creates a Job in the given Experiment.",
      method: "PUT",
      path: JOB,
      operationId: "Jobs_Create",
      inputSchema: jobCreateSchema,
      execute: (input) =>
        client.jobsCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          workspaceName: input.workspaceName,
          experimentName: input.experimentName,
          jobName: input.jobName,
          body: { properties: input.properties } as JsonObject,
        }),
    }),
    defineTool({
      name: "jobs_list_output_files",
      description: "Lists all directories and files inside the given directory of the Job's output directory.",
      method: "POST",
      path: `${JOB}/listOutputFiles`,
      operationId: "Jobs_ListOutputFiles",
      inputSchema: listOutputFilesSchema,
      execute: (input) => client.jobsListOutputFiles(input),
    }),
    defineTool({
      name: "jobs_list_remote_login_information",
      description:
        "Gets a list of currently existing nodes used for the Job execution with node id, public IP and SSH port.",
      method: "POST",
      path: `${JOB}/listRemoteLoginInformation`,
      operationId: "Jobs_ListRemoteLoginInformation",
      inputSchema: jobSchema,
      execute: (input) => client.jobsListRemoteLoginInformation(input),
    }),
    defineTool({
      name: "jobs_terminate",
      description: "Terminates a job.",
      method: "POST",
      path: `${JOB}/terminate`,
      operationId: "Jobs_Terminate",
      inputSchema: jobSchema,
      execute: (input) => client.jobsTerminate(input),
    }),
    defineTool({
      name: "file_servers_list_by_workspace",
      description: "Gets a list of File Servers associated with the specified workspace.",
      method: "GET",
      path: `${WORKSPACE}/fileServers`,
      operationId: "FileServers_ListByWorkspace",
      inputSchema: workspaceListSchema,
      execute: (input) => client.fileServersListByWorkspace(input),
    }),
    defineTool({
      name: "file_servers_delete",
      description: "Deletes a File Server.",
      method: "DELETE",
      path: FILE_SERVER,
      operationId: "FileServers_Delete",
      inputSchema: fileServerSchema,
      execute: (input) => client.fileServersDelete(input),
    }),
    defineTool({
      name: "file_servers_get",
      description: "Gets information about a File Server.",
      method: "GET",
      path: FILE_SERVER,
      operationId: "FileServers_Get",
      inputSchema: fileServerSchema,
      execute: (input) => client.fileServersGet(input),
    }),
    defineTool({
      name: "file_servers_create",
      description: "Creates a File Server in the given workspace.",
      method: "PUT",
      path: FILE_SERVER,
      operationId: "FileServers_Create",
      inputSchema: fileServerCreateSchema,
      execute: (input) =>
        client.fileServersCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          workspaceName: input.workspaceName,
          fileServerName: input.fileServerName,
          body: { properties: input.properties } as JsonObject,
        }),
    }),
  ];
  return tools;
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
