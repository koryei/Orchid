import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContainerExecRequest,
  type ContainerExecResponse,
  type ContainerGroup,
  type ContainerGroupListResult,
  type Logs,
  type OperationListResult,
  type Resource,
  type UsageListResult,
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

/** Semantic MCP server exposing every operation of the Azure Container Instance API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerinstance-containerinstance-2018-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const SUBSCRIPTION_GROUPS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups";
const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages";
const RESOURCE_GROUP_GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP_PATH = `${RESOURCE_GROUP_GROUPS_PATH}/{containerGroupName}`;
const CONTAINER_PATH = `${GROUP_PATH}/containers/{containerName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const containerGroupNameSchema = z.string().min(1).describe("The name of the container group");

const containerNameSchema = z.string().min(1).describe("The name of the container instance");

const locationSchema = z.string().min(1).describe("The identifier for the physical azure location");

const tagsSchema = z.record(z.string()).describe("Resource tags as string key/value pairs");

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

const usageSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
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

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listLogsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    tail: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("The number of lines to show from the tail of the container instance log"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const execSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    command: z.string().min(1).describe("The command to be executed"),
    cols: z.number().int().positive().optional().describe("The column size of the terminal"),
    rows: z.number().int().positive().optional().describe("The row size of the terminal"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    tags: tagsSchema,
    location: z.string().min(1).optional().describe("The resource location"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const portSchema = z
  .object({
    port: z.number().int().min(1).max(65535),
    protocol: z.enum(["TCP", "UDP"]).optional(),
  })
  .strict();

const environmentVariableSchema = z
  .object({
    name: z.string().min(1),
    value: z.string().optional(),
    secureValue: z.string().optional(),
  })
  .strict();

const resourceRequirementsSchema = z
  .object({
    requests: z
      .object({
        cpu: z.number().positive(),
        memoryInGB: z.number().positive(),
      })
      .strict(),
    limits: z
      .object({
        cpu: z.number().positive().optional(),
        memoryInGB: z.number().positive().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const volumeMountSchema = z
  .object({
    name: z.string().min(1),
    mountPath: z.string().min(1),
    readOnly: z.boolean().optional(),
  })
  .strict();

const containerPropertiesSchema = z
  .object({
    image: z.string().min(1),
    resources: resourceRequirementsSchema,
    command: z.array(z.string()).optional(),
    environmentVariables: z.array(environmentVariableSchema).optional(),
    ports: z.array(portSchema).optional(),
    volumeMounts: z.array(volumeMountSchema).optional(),
  })
  .strict();

const volumeSchema = z
  .object({
    name: z.string().min(1),
    azureFile: z
      .object({
        shareName: z.string().min(1),
        storageAccountName: z.string().min(1),
        storageAccountKey: z.string().optional(),
        readOnly: z.boolean().optional(),
      })
      .strict()
      .optional(),
    emptyDir: z.object({}).strict().optional(),
    gitRepo: z
      .object({
        repository: z.string().min(1),
        directory: z.string().optional(),
        revision: z.string().optional(),
      })
      .strict()
      .optional(),
    secret: z.record(z.string()).optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    location: z.string().min(1).describe("The resource location"),
    osType: z.enum(["Windows", "Linux"]),
    restartPolicy: z.enum(["Always", "OnFailure", "Never"]).optional(),
    tags: tagsSchema.optional(),
    containers: z
      .array(
        z
          .object({
            name: z.string().min(1),
            properties: containerPropertiesSchema,
          })
          .strict()
      )
      .min(1),
    ipAddress: z
      .object({
        type: z.literal("Public"),
        ports: z.array(portSchema).min(1),
        ip: z.string().optional(),
        dnsNameLabel: z.string().optional(),
        fqdn: z.string().optional(),
      })
      .strict()
      .optional(),
    imageRegistryCredentials: z
      .array(
        z
          .object({
            server: z.string().min(1),
            username: z.string().min(1),
            password: z.string().optional(),
          })
          .strict()
      )
      .optional(),
    volumes: z.array(volumeSchema).optional(),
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `Lists the operations for the Azure Container Instance service from GET ${OPERATIONS_PATH}.`,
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
        "Gets a list of container groups in the specified subscription, including containers, registry " +
        `credentials, restart policy, IP address type, OS type, state and volumes, from GET ${SUBSCRIPTION_GROUPS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_GROUPS_PATH,
      operationId: "ContainerGroups_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_group_usage_list",
      description: `Gets the usage for a subscription in a location from GET ${USAGES_PATH}.`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "ContainerGroupUsage_List",
      inputSchema: usageSchema,
      handler: (input) =>
        run(usageSchema, input, async (parsed): Promise<UsageListResult> =>
          client.containerGroupUsageList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_groups_list_by_resource_group",
      description:
        "Gets a list of container groups in the specified subscription and resource group from GET " +
        `${RESOURCE_GROUP_GROUPS_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_GROUPS_PATH,
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_groups_get",
      description: `Gets the properties of the specified container group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ContainerGroups_Get",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.containerGroupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_groups_create_or_update",
      description: `Creates or updates container groups with the specified configuration via PUT ${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "ContainerGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerGroup> => {
          const group: ContainerGroup = {
            location: parsed.location,
            tags: parsed.tags,
            properties: {
              containers: parsed.containers.map((container) => ({
                name: container.name,
                properties: {
                  image: container.properties.image,
                  resources: container.properties.resources,
                  command: container.properties.command,
                  environmentVariables: container.properties.environmentVariables,
                  ports: container.properties.ports,
                  volumeMounts: container.properties.volumeMounts,
                },
              })),
              osType: parsed.osType,
              restartPolicy: parsed.restartPolicy,
              ipAddress: parsed.ipAddress,
              imageRegistryCredentials: parsed.imageRegistryCredentials,
              volumes: parsed.volumes,
            },
          };
          return client.containerGroupsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            containerGroup: group,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "container_groups_update",
      description: `Updates container group tags with the specified values via PATCH ${GROUP_PATH}.`,
      method: "PATCH",
      path: GROUP_PATH,
      operationId: "ContainerGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<ContainerGroup> => {
          const resource: Resource = { tags: parsed.tags, location: parsed.location };
          return client.containerGroupsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            resource,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "container_groups_delete",
      description:
        "Deletes the specified container group in the subscription and resource group without deleting " +
        `other user-provided resources such as volumes, via DELETE ${GROUP_PATH}.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "ContainerGroups_Delete",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<ContainerGroup | undefined> =>
          client.containerGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_groups_restart",
      description: `Restarts all containers in a container group in place via POST ${GROUP_PATH}/restart.`,
      method: "POST",
      path: `${GROUP_PATH}/restart`,
      operationId: "ContainerGroups_Restart",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<undefined> => {
          await client.containerGroupsRestart({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "container_groups_stop",
      description:
        "Stops all containers in a container group; compute resources are deallocated and billing stops, " +
        `via POST ${GROUP_PATH}/stop.`,
      method: "POST",
      path: `${GROUP_PATH}/stop`,
      operationId: "ContainerGroups_Stop",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<undefined> => {
          await client.containerGroupsStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
        }),
    },
    {
      name: "container_execute_command",
      description:
        "Executes a command for a specific container instance in a resource group and container group " +
        `via POST ${CONTAINER_PATH}/exec.`,
      method: "POST",
      path: `${CONTAINER_PATH}/exec`,
      operationId: "Container_ExecuteCommand",
      inputSchema: execSchema,
      handler: (input) =>
        run(execSchema, input, async (parsed): Promise<ContainerExecResponse> => {
          const request: ContainerExecRequest = { command: parsed.command };
          if (parsed.cols !== undefined || parsed.rows !== undefined) {
            return client.containerExecuteCommand({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              containerGroupName: parsed.containerGroupName,
              containerName: parsed.containerName,
              request: { ...request, terminalSize: { cols: parsed.cols, rows: parsed.rows } },
              apiVersion: parsed.apiVersion,
            });
          }
          return client.containerExecuteCommand({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            containerName: parsed.containerName,
            request,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "container_list_logs",
      description: `Gets the logs for a specified container instance from GET ${CONTAINER_PATH}/logs.`,
      method: "GET",
      path: `${CONTAINER_PATH}/logs`,
      operationId: "Container_ListLogs",
      inputSchema: listLogsSchema,
      handler: (input) =>
        run(listLogsSchema, input, async (parsed): Promise<Logs> =>
          client.containerListLogs({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            containerName: parsed.containerName,
            tail: parsed.tail,
            apiVersion: parsed.apiVersion,
          })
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
