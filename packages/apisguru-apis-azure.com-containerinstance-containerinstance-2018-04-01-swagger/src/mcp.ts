import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ContainerExecRequest,
  type ContainerExecResponse,
  type ContainerGroup,
  type ContainerGroupListResult,
  type ContainerGroupParams,
  type ContainerLogsParams,
  type LaunchExecParams,
  type Logs,
  type OperationListResult,
  type Resource,
  type ResourceGroupParams,
  type SubscriptionParams,
  type UsageListParams,
  type UsageListResult,
  type VolumeMount,
  type ContainerNetworkProtocol,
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

/** Semantic MCP server exposing every operation of the ACI management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerinstance-containerinstance-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const SUBSCRIPTION_GROUPS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups";
const USAGES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP_NAME_PATH = `${GROUP_PATH}/{containerGroupName}`;
const EXEC_PATH = `${GROUP_NAME_PATH}/containers/{containerName}/exec`;
const LOGS_PATH = `${GROUP_NAME_PATH}/containers/{containerName}/logs`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-04-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const containerGroupNameSchema = z.string().min(1).describe("The name of the container group");

const containerNameSchema = z.string().min(1).describe("The name of the container instance");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const usageListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: z.string().min(1).describe("The identifier for the physical azure location"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const protocolSchema: z.ZodType<ContainerNetworkProtocol> = z
  .enum(["TCP", "UDP"])
  .describe("The protocol associated with the port");

const portSchema = z
  .object({
    port: z.number().int().describe("The port number"),
    protocol: protocolSchema.optional(),
  })
  .strict();

const volumeMountSchema: z.ZodType<VolumeMount> = z
  .object({
    mountPath: z.string().min(1).describe("The path within the container where the volume is mounted"),
    name: z.string().min(1).describe("The name of the volume mount"),
    readOnly: z.boolean().optional().describe("Whether the volume mount is read-only"),
  })
  .strict();

const environmentVariableSchema = z
  .object({
    name: z.string().min(1).describe("The name of the environment variable"),
    value: z.string().describe("The value of the environment variable"),
  })
  .strict();

const resourceRequestsSchema = z
  .object({
    cpu: z.number().describe("The CPU request of this container instance"),
    memoryInGB: z.number().describe("The memory request in GB of this container instance"),
  })
  .strict();

const resourceLimitsSchema = z
  .object({
    cpu: z.number().optional().describe("The CPU limit of this container instance"),
    memoryInGB: z.number().optional().describe("The memory limit in GB of this container instance"),
  })
  .strict();

const resourceRequirementsSchema = z
  .object({
    limits: resourceLimitsSchema.optional(),
    requests: resourceRequestsSchema,
  })
  .strict();

const containerPortSchema = z
  .object({
    port: z.number().int().describe("The port number exposed within the container group"),
    protocol: protocolSchema.optional(),
  })
  .strict();

const containerStateSchema = z
  .object({
    detailStatus: z.string().optional(),
    exitCode: z.number().int().optional(),
    finishTime: z.string().optional(),
    startTime: z.string().optional(),
    state: z.string().optional(),
  })
  .strict();

const eventSchema = z
  .object({
    count: z.number().int().optional(),
    firstTimestamp: z.string().optional(),
    lastTimestamp: z.string().optional(),
    message: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const containerInstanceViewSchema = z
  .object({
    currentState: containerStateSchema.optional(),
    events: z.array(eventSchema).optional(),
    previousState: containerStateSchema.optional(),
    restartCount: z.number().int().optional(),
  })
  .strict();

const containerSchema = z
  .object({
    name: z.string().min(1).describe("The user-provided name of the container instance"),
    properties: z
      .object({
        command: z.array(z.string()).optional().describe("The commands to execute"),
        environmentVariables: z.array(environmentVariableSchema).optional(),
        image: z.string().min(1).describe("The name of the image used to create the container"),
        instanceView: containerInstanceViewSchema.optional(),
        ports: z.array(containerPortSchema).optional(),
        resources: resourceRequirementsSchema,
        volumeMounts: z.array(volumeMountSchema).optional(),
      })
      .strict(),
  })
  .strict();

const imageRegistryCredentialSchema = z
  .object({
    password: z.string().optional().describe("The password for the private registry"),
    server: z.string().min(1).describe("The Docker image registry server"),
    username: z.string().min(1).describe("The username for the private registry"),
  })
  .strict();

const ipAddressSchema = z
  .object({
    dnsNameLabel: z.string().optional().describe("The Dns name label for the IP"),
    fqdn: z.string().optional().describe("The FQDN for the IP"),
    ip: z.string().optional().describe("The IP exposed to the public internet"),
    ports: z.array(portSchema).describe("The list of ports exposed on the container group"),
    type: z.enum(["Public"]).describe("Specifies if the IP is exposed to the public internet"),
  })
  .strict();

const azureFileVolumeSchema = z
  .object({
    readOnly: z.boolean().optional(),
    shareName: z.string().min(1).describe("The name of the Azure File share"),
    storageAccountKey: z.string().optional(),
    storageAccountName: z.string().min(1).describe("The storage account name"),
  })
  .strict();

const gitRepoVolumeSchema = z
  .object({
    directory: z.string().optional().describe("Target directory name"),
    repository: z.string().min(1).describe("Repository URL"),
    revision: z.string().optional().describe("Commit hash for the specified revision"),
  })
  .strict();

const volumeSchema = z
  .object({
    azureFile: azureFileVolumeSchema.optional(),
    emptyDir: z.object({}).strict().optional(),
    gitRepo: gitRepoVolumeSchema.optional(),
    name: z.string().min(1).describe("The name of the volume"),
    secret: z.record(z.string()).optional(),
  })
  .strict();

const containerGroupInstanceViewSchema = z
  .object({
    events: z.array(eventSchema).optional().describe("The events of this container group"),
    state: z.string().optional().describe("The state of the container group"),
  })
  .strict();

const containerGroupPropertiesSchema = z
  .object({
    containers: z.array(containerSchema).min(1).describe("The containers within the container group"),
    imageRegistryCredentials: z.array(imageRegistryCredentialSchema).optional(),
    instanceView: containerGroupInstanceViewSchema.optional(),
    ipAddress: ipAddressSchema.optional(),
    osType: z.enum(["Windows", "Linux"]).describe("The operating system type"),
    provisioningState: z.string().optional(),
    restartPolicy: z.enum(["Always", "OnFailure", "Never"]).optional(),
    volumes: z.array(volumeSchema).optional(),
  })
  .strict();

const containerGroupBodySchema: z.ZodType<ContainerGroup> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("The resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional().describe("The resource tags"),
    type: z.string().optional(),
    properties: containerGroupPropertiesSchema,
  })
  .strict();

const containerGroupResourceBodySchema: z.ZodType<Resource> = z
  .object({
    id: z.string().optional(),
    location: z.string().optional().describe("The resource location"),
    name: z.string().optional(),
    tags: z.record(z.string()).optional().describe("The resource tags"),
    type: z.string().optional(),
  })
  .strict();

const containerExecRequestSchema: z.ZodType<ContainerExecRequest> = z
  .object({
    command: z.string().optional().describe("The command to be executed"),
    terminalSize: z
      .object({
        column: z.number().int().optional().describe("The column size of the terminal"),
        row: z.number().int().optional().describe("The row size of the terminal"),
      })
      .strict()
      .optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: containerGroupBodySchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: containerGroupResourceBodySchema,
  })
  .strict();

const launchExecSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    apiVersion: apiVersionSchema,
    body: containerExecRequestSchema,
  })
  .strict();

const logsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    tail: z
      .number()
      .int()
      .optional()
      .describe("The number of lines to show from the tail of the container instance log"),
    apiVersion: apiVersionSchema,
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

function groupParams(parsed: z.infer<typeof containerGroupSchema>): ContainerGroupParams {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    containerGroupName: parsed.containerGroupName,
    apiVersion: parsed.apiVersion,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Lists the available Azure Container Instance operations from GET ${OPERATIONS_PATH}.`,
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
      name: "container_groups_list",
      description:
        `Lists container groups in the subscription including containers, registry credentials, ` +
        `restart policy, IP address type, OS type, state and volumes from GET ${SUBSCRIPTION_GROUPS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_GROUPS_PATH,
      operationId: "ContainerGroups_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          } satisfies SubscriptionParams)
        ),
    },
    {
      name: "container_group_usage_list",
      description: `Gets the usage for a subscription in a location from GET ${USAGES_PATH}.`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "ContainerGroupUsage_List",
      inputSchema: usageListSchema,
      handler: (input) =>
        run(usageListSchema, input, async (parsed): Promise<UsageListResult> =>
          client.containerGroupUsageList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          } satisfies UsageListParams)
        ),
    },
    {
      name: "container_groups_list_by_resource_group",
      description: `Lists container groups in a subscription and resource group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          } satisfies ResourceGroupParams)
        ),
    },
    {
      name: "container_groups_get",
      description: `Gets the properties of a container group from GET ${GROUP_NAME_PATH}.`,
      method: "GET",
      path: GROUP_NAME_PATH,
      operationId: "ContainerGroups_Get",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(containerGroupSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.containerGroupsGet(groupParams(parsed))
        ),
    },
    {
      name: "container_groups_create_or_update",
      description: `Creates or updates a container group from PUT ${GROUP_NAME_PATH}.`,
      method: "PUT",
      path: GROUP_NAME_PATH,
      operationId: "ContainerGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.containerGroupsCreateOrUpdate({
            ...groupParams(parsed),
            body: parsed.body,
          })
        ),
    },
    {
      name: "container_groups_update",
      description: `Updates container group tags from PATCH ${GROUP_NAME_PATH}.`,
      method: "PATCH",
      path: GROUP_NAME_PATH,
      operationId: "ContainerGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.containerGroupsUpdate({
            ...groupParams(parsed),
            body: parsed.body,
          })
        ),
    },
    {
      name: "container_groups_delete",
      description: `Deletes a container group from DELETE ${GROUP_NAME_PATH}.`,
      method: "DELETE",
      path: GROUP_NAME_PATH,
      operationId: "ContainerGroups_Delete",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(containerGroupSchema, input, async (parsed): Promise<ContainerGroup | undefined> =>
          client.containerGroupsDelete(groupParams(parsed))
        ),
    },
    {
      name: "start_container_launch_exec",
      description: `Starts the exec command for a container instance from POST ${EXEC_PATH}.`,
      method: "POST",
      path: EXEC_PATH,
      operationId: "StartContainer_LaunchExec",
      inputSchema: launchExecSchema,
      handler: (input) =>
        run(launchExecSchema, input, async (parsed): Promise<ContainerExecResponse> =>
          client.startContainerLaunchExec({
            ...groupParams(parsed),
            containerName: parsed.containerName,
            body: parsed.body,
          } satisfies LaunchExecParams)
        ),
    },
    {
      name: "container_logs_list",
      description: `Gets the logs for a container instance from GET ${LOGS_PATH}.`,
      method: "GET",
      path: LOGS_PATH,
      operationId: "ContainerLogs_List",
      inputSchema: logsSchema,
      handler: (input) =>
        run(logsSchema, input, async (parsed): Promise<Logs> =>
          client.containerLogsList({
            ...groupParams(parsed),
            containerName: parsed.containerName,
            tail: parsed.tail,
          } satisfies ContainerLogsParams)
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
