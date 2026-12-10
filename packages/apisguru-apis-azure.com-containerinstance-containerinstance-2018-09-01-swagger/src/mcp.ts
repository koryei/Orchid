import { z } from "zod";
import {
  ApiError,
  ContainerInstanceClient,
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

/** Semantic MCP server exposing every operation of Azure Container Instance. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerinstance-containerinstance-2018-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const GROUPS_BY_SUBSCRIPTION =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups";
const USAGES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages";
const GROUPS_BY_RESOURCE_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const CONTAINER_GROUP_PATH = `${GROUPS_BY_RESOURCE_GROUP}/{containerGroupName}`;
const CONTAINER_EXEC_PATH = `${CONTAINER_GROUP_PATH}/containers/{containerName}/exec`;
const CONTAINER_LOGS_PATH = `${CONTAINER_GROUP_PATH}/containers/{containerName}/logs`;
const CONTAINER_RESTART_PATH = `${CONTAINER_GROUP_PATH}/restart`;
const CONTAINER_STOP_PATH = `${CONTAINER_GROUP_PATH}/stop`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const containerGroupNameSchema = z.string().min(1).describe("The name of the container group");

const containerNameSchema = z.string().min(1).describe("The name of the container instance");

const locationSchema = z.string().min(1).describe("The identifier for the physical azure location");

const tailSchema = z
  .number()
  .int()
  .nonnegative()
  .optional()
  .describe("The number of lines to show from the tail of the container instance log");

const commonShape = {
  apiVersion: apiVersionSchema,
  subscriptionId: subscriptionIdSchema,
};

const portSchema = z
  .object({
    port: z.number().int().describe("The port number"),
    protocol: z.enum(["TCP", "UDP"]).optional().describe("The protocol associated with the port"),
  })
  .strict();

const volumeSchema = z
  .object({
    name: z.string().describe("The name of the volume"),
    azureFile: z
      .object({
        readOnly: z.boolean().optional(),
        shareName: z.string(),
        storageAccountKey: z.string().optional(),
        storageAccountName: z.string(),
      })
      .strict()
      .optional(),
    emptyDir: z.object({}).strict().optional(),
    gitRepo: z
      .object({
        directory: z.string().optional(),
        repository: z.string(),
        revision: z.string().optional(),
      })
      .strict()
      .optional(),
    secret: z.record(z.string()).optional(),
  })
  .strict();

const containerGroupBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        containers: z
          .array(
            z
              .object({
                name: z.string(),
                properties: z
                  .object({
                    image: z.string(),
                    command: z.array(z.string()).optional(),
                    environmentVariables: z
                      .array(
                        z
                          .object({
                            name: z.string(),
                            value: z.string().optional(),
                            secureValue: z.string().optional(),
                          })
                          .strict()
                      )
                      .optional(),
                    ports: z.array(z.object({ port: z.number().int(), protocol: z.enum(["TCP", "UDP"]).optional() }).strict()).optional(),
                    resources: z
                      .object({
                        requests: z
                          .object({ cpu: z.number(), memoryInGB: z.number() })
                          .strict(),
                        limits: z
                          .object({ cpu: z.number(), memoryInGB: z.number() })
                          .strict()
                          .optional(),
                      })
                      .strict(),
                  })
                  .strict(),
              })
              .strict()
          )
          .optional(),
        imageRegistryCredentials: z
          .array(
            z
              .object({
                server: z.string(),
                username: z.string(),
                password: z.string().optional(),
              })
              .strict()
          )
          .optional(),
        ipAddress: z
          .object({
            type: z.enum(["Public", "Private"]),
            ports: z.array(portSchema),
            dnsNameLabel: z.string().optional(),
          })
          .strict()
          .optional(),
        osType: z.enum(["Windows", "Linux"]).optional(),
        restartPolicy: z.enum(["Always", "OnFailure", "Never"]).optional(),
        volumes: z.array(volumeSchema).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listOperationsSchema = z.object({ ...commonShape }).strict();

const listSubscriptionGroupsSchema = z.object({ ...commonShape }).strict();

const listUsagesSchema = z
  .object({
    location: locationSchema,
    ...commonShape,
  })
  .strict();

const listResourceGroupGroupsSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    ...commonShape,
  })
  .strict();

const containerGroupSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    ...commonShape,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    body: containerGroupBodySchema.describe("The properties of the container group"),
    ...commonShape,
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    body: z
      .object({
        tags: z.record(z.string()).optional(),
        location: z.string().optional(),
      })
      .strict()
      .describe("The container group resource with just the tags to be updated"),
    ...commonShape,
  })
  .strict();

const containerSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    ...commonShape,
  })
  .strict();

const executeCommandSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    body: z
      .object({
        command: z.string().optional().describe("The command to be executed"),
        terminalSize: z
          .object({ cols: z.number().int().optional(), rows: z.number().int().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .describe("The request for the exec command"),
    ...commonShape,
  })
  .strict();

const listLogsSchema = z
  .object({
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    tail: tailSchema,
    ...commonShape,
  })
  .strict();

type ListOperationsInput = z.infer<typeof listOperationsSchema>;
type ListSubscriptionGroupsInput = z.infer<typeof listSubscriptionGroupsSchema>;
type ListUsagesInput = z.infer<typeof listUsagesSchema>;
type ListResourceGroupGroupsInput = z.infer<typeof listResourceGroupGroupsSchema>;
type ContainerGroupInput = z.infer<typeof containerGroupSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;
type UpdateInput = z.infer<typeof updateSchema>;
type ContainerInput = z.infer<typeof containerSchema>;
type ExecuteCommandInput = z.infer<typeof executeCommandSchema>;
type ListLogsInput = z.infer<typeof listLogsSchema>;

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
export function createMcpTools(client: ContainerInstanceClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: `List the operations for Azure Container Instance service from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(
          listOperationsSchema,
          input,
          async (parsed: ListOperationsInput): Promise<OperationListResult> =>
            client.listOperations({ ...parsed })
        ),
    },
    {
      name: "container_groups_list",
      description: `Get a list of container groups in the specified subscription from GET ${GROUPS_BY_SUBSCRIPTION}.`,
      method: "GET",
      path: GROUPS_BY_SUBSCRIPTION,
      operationId: "ContainerGroups_List",
      inputSchema: listSubscriptionGroupsSchema,
      handler: (input) =>
        run(
          listSubscriptionGroupsSchema,
          input,
          async (parsed: ListSubscriptionGroupsInput): Promise<ContainerGroupListResult> =>
            client.listContainerGroups({ ...parsed })
        ),
    },
    {
      name: "container_group_usage_list",
      description: `Get the usage for a subscription from GET ${USAGES_PATH}.`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "ContainerGroupUsage_List",
      inputSchema: listUsagesSchema,
      handler: (input) =>
        run(listUsagesSchema, input, async (parsed: ListUsagesInput): Promise<UsageListResult> =>
          client.listContainerGroupUsages(parsed.location, { ...parsed })
        ),
    },
    {
      name: "container_groups_list_by_resource_group",
      description: `Get a list of container groups in a subscription and resource group from GET ${GROUPS_BY_RESOURCE_GROUP}.`,
      method: "GET",
      path: GROUPS_BY_RESOURCE_GROUP,
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: listResourceGroupGroupsSchema,
      handler: (input) =>
        run(
          listResourceGroupGroupsSchema,
          input,
          async (parsed: ListResourceGroupGroupsInput): Promise<ContainerGroupListResult> =>
            client.listContainerGroupsByResourceGroup(parsed.resourceGroupName, { ...parsed })
        ),
    },
    {
      name: "container_groups_get",
      description: `Get the properties of the specified container group from GET ${CONTAINER_GROUP_PATH}.`,
      method: "GET",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_Get",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(containerGroupSchema, input, async (parsed: ContainerGroupInput): Promise<ContainerGroup> =>
          client.getContainerGroup({ ...parsed })
        ),
    },
    {
      name: "container_groups_create_or_update",
      description: `Create or update a container group with PUT ${CONTAINER_GROUP_PATH}.`,
      method: "PUT",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed: CreateOrUpdateInput): Promise<ContainerGroup> =>
            client.createOrUpdateContainerGroup(
              {
                resourceGroupName: parsed.resourceGroupName,
                containerGroupName: parsed.containerGroupName,
                apiVersion: parsed.apiVersion,
                subscriptionId: parsed.subscriptionId,
              },
              parsed.body as ContainerGroup
            )
        ),
    },
    {
      name: "container_groups_update",
      description: `Update container group tags with PATCH ${CONTAINER_GROUP_PATH}.`,
      method: "PATCH",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed: UpdateInput): Promise<ContainerGroup> =>
          client.updateContainerGroup(
            {
              resourceGroupName: parsed.resourceGroupName,
              containerGroupName: parsed.containerGroupName,
              apiVersion: parsed.apiVersion,
              subscriptionId: parsed.subscriptionId,
            },
            parsed.body as Resource
          )
        ),
    },
    {
      name: "container_groups_delete",
      description: `Delete the specified container group with DELETE ${CONTAINER_GROUP_PATH}.`,
      method: "DELETE",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_Delete",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(
          containerGroupSchema,
          input,
          async (parsed: ContainerGroupInput): Promise<ContainerGroup | undefined> =>
            client.deleteContainerGroup({ ...parsed })
        ),
    },
    {
      name: "container_execute_command",
      description: `Execute a command in a container instance with POST ${CONTAINER_EXEC_PATH}.`,
      method: "POST",
      path: CONTAINER_EXEC_PATH,
      operationId: "Container_ExecuteCommand",
      inputSchema: executeCommandSchema,
      handler: (input) =>
        run(
          executeCommandSchema,
          input,
          async (parsed: ExecuteCommandInput): Promise<ContainerExecResponse> =>
            client.executeContainerCommand(
              {
                resourceGroupName: parsed.resourceGroupName,
                containerGroupName: parsed.containerGroupName,
                containerName: parsed.containerName,
                apiVersion: parsed.apiVersion,
                subscriptionId: parsed.subscriptionId,
              },
              parsed.body as ContainerExecRequest
            )
        ),
    },
    {
      name: "container_list_logs",
      description: `Get the logs for a container instance from GET ${CONTAINER_LOGS_PATH}.`,
      method: "GET",
      path: CONTAINER_LOGS_PATH,
      operationId: "Container_ListLogs",
      inputSchema: listLogsSchema,
      handler: (input) =>
        run(listLogsSchema, input, async (parsed: ListLogsInput): Promise<Logs> =>
          client.listContainerLogs({ ...parsed })
        ),
    },
    {
      name: "container_groups_restart",
      description: `Restart all containers in a container group with POST ${CONTAINER_RESTART_PATH}.`,
      method: "POST",
      path: CONTAINER_RESTART_PATH,
      operationId: "ContainerGroups_Restart",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(containerGroupSchema, input, async (parsed: ContainerGroupInput): Promise<null> => {
          await client.restartContainerGroup({ ...parsed });
          return null;
        }),
    },
    {
      name: "container_groups_stop",
      description: `Stop all containers in a container group with POST ${CONTAINER_STOP_PATH}.`,
      method: "POST",
      path: CONTAINER_STOP_PATH,
      operationId: "ContainerGroups_Stop",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(containerGroupSchema, input, async (parsed: ContainerGroupInput): Promise<null> => {
          await client.stopContainerGroup({ ...parsed });
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContainerInstanceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContainerInstanceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContainerInstanceClient());
