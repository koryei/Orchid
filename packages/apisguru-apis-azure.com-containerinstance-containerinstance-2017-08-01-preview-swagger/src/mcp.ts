import { z } from "zod";
import {
  ApiError,
  ContainerInstanceClient,
  type ContainerGroup,
  type ContainerGroupListResult,
  type Logs,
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

const SERVER_NAME =
  "apisguru-apis-azure.com-containerinstance-containerinstance-2017-08-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const GROUPS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP = `${GROUPS}/{containerGroupName}`;

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group that contains the container group.");
const containerGroupNameSchema = z.string().min(1).describe("The name of the container group.");
const containerNameSchema = z.string().min(1).describe("The name of the container instance.");

const azureFileVolumeSchema = z
  .object({
    readOnly: z.boolean().optional().describe("Whether the Azure File share is mounted read-only."),
    shareName: z.string().min(1).describe("The name of the Azure File share to be mounted."),
    storageAccountKey: z.string().optional().describe("The storage account access key."),
    storageAccountName: z
      .string()
      .min(1)
      .describe("The name of the storage account that contains the Azure File share."),
  })
  .strict();

const volumeSchema = z
  .object({
    azureFile: azureFileVolumeSchema.describe("The properties of the Azure File volume."),
    name: z.string().min(1).describe("The name of the volume."),
  })
  .strict();

const portSchema = z
  .object({
    port: z.number().int().describe("The port number."),
    protocol: z.enum(["TCP", "UDP"]).optional().describe("The protocol associated with the port."),
  })
  .strict();

const ipAddressSchema = z
  .object({
    ip: z.string().optional().describe("The IP exposed to the public internet."),
    ports: z.array(portSchema).describe("The list of ports exposed on the container group."),
    type: z.literal("Public").describe("Specifies if the IP is exposed to the public internet."),
  })
  .strict();

const imageRegistryCredentialSchema = z
  .object({
    password: z.string().optional().describe("The password for the private registry."),
    server: z.string().min(1).describe("The Docker image registry server."),
    username: z.string().min(1).describe("The username for the private registry."),
  })
  .strict();

const containerPortSchema = z
  .object({ port: z.number().int().describe("The port number exposed within the container group.") })
  .strict();

const environmentVariableSchema = z
  .object({
    name: z.string().min(1).describe("The name of the environment variable."),
    value: z.string().describe("The value of the environment variable."),
  })
  .strict();

const resourceRequestsSchema = z
  .object({
    memoryInGB: z.number().describe("The memory request in GB."),
    cpu: z.number().describe("The CPU request."),
  })
  .strict();

const resourceRequirementsSchema = z
  .object({
    limits: z
      .object({
        cpu: z.number().optional().describe("The CPU limit."),
        memoryInGB: z.number().optional().describe("The memory limit in GB."),
      })
      .strict()
      .optional()
      .describe("The resource limits."),
    requests: resourceRequestsSchema.describe("The resource requests."),
  })
  .strict();

const volumeMountSchema = z
  .object({
    mountPath: z.string().min(1).describe("The path within the container to mount the volume."),
    name: z.string().min(1).describe("The name of the volume mount."),
    readOnly: z.boolean().optional().describe("Whether the volume mount is read-only."),
  })
  .strict();

const containerStateSchema = z
  .object({
    detailStatus: z.string().optional().describe("The human-readable status."),
    exitCode: z.number().int().optional().describe("The container exit code."),
    finishTime: z.string().optional().describe("When the state finished."),
    startTime: z.string().optional().describe("When the state started."),
    state: z.string().optional().describe("The container state."),
  })
  .strict();

const containerInstanceViewSchema = z
  .object({
    currentState: containerStateSchema.optional().describe("The current state."),
    events: z
      .array(
        z
          .object({
            count: z.number().int().optional().describe("The count of the event."),
            firstTimestamp: z.string().optional().describe("The earliest logged event."),
            lastTimestamp: z.string().optional().describe("The latest logged event."),
            message: z.string().optional().describe("The event message."),
            type: z.string().optional().describe("The event type."),
          })
          .strict()
      )
      .optional()
      .describe("The container events."),
    previousState: containerStateSchema.optional().describe("The previous state."),
    restartCount: z.number().int().optional().describe("The restart count."),
  })
  .strict();

const containerSchema = z
  .object({
    name: z.string().min(1).describe("The user-provided name of the container instance."),
    properties: z
      .object({
        command: z.array(z.string()).optional().describe("The commands to execute, in exec form."),
        environmentVariables: z
          .array(environmentVariableSchema)
          .optional()
          .describe("The environment variables to set."),
        image: z.string().min(1).describe("The name of the image used to create the container."),
        instanceView: containerInstanceViewSchema
          .optional()
          .describe("The read-only instance view of the container instance."),
        ports: z.array(containerPortSchema).optional().describe("The exposed ports."),
        resources: resourceRequirementsSchema.describe("The resource requirements."),
        volumeMounts: z.array(volumeMountSchema).optional().describe("The volume mounts."),
      })
      .strict()
      .describe("The container instance properties."),
  })
  .strict();

const containerGroupSchema = z
  .object({
    id: z.string().optional().describe("The resource id."),
    location: z.string().min(1).describe("The resource location."),
    name: z.string().optional().describe("The resource name."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    type: z.string().optional().describe("The resource type."),
    properties: z
      .object({
        containers: z
          .array(containerSchema)
          .describe("The containers within the container group."),
        imageRegistryCredentials: z
          .array(imageRegistryCredentialSchema)
          .optional()
          .describe("The image registry credentials."),
        ipAddress: ipAddressSchema.optional().describe("The IP address of the container group."),
        osType: z.enum(["Windows", "Linux"]).describe("The operating system type."),
        provisioningState: z
          .string()
          .optional()
          .describe("The read-only provisioning state of the container group."),
        restartPolicy: z.literal("always").optional().describe("The restart policy."),
        state: z.string().optional().describe("The read-only current state of the group."),
        volumes: z.array(volumeSchema).optional().describe("The volumes of the container group."),
      })
      .strict()
      .describe("The container group properties."),
  })
  .strict();

const listGroupsSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const groupKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    body: containerGroupSchema.describe("The properties of the container group."),
  })
  .strict();

const containerLogsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    tail: z
      .number()
      .int()
      .optional()
      .describe("The number of lines to show from the tail of the log."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ContainerInstanceClient): readonly McpTool[] {
  return [
    {
      name: "container_groups_list",
      description: "Get a list of container groups in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      operationId: "ContainerGroups_List",
      inputSchema: listGroupsSchema,
      handler: (input) =>
        run(
          listGroupsSchema,
          input,
          async (parsed): Promise<ContainerGroupListResult> =>
            client.listContainerGroups(parsed.subscriptionId)
        ),
    },
    {
      name: "container_groups_list_by_resource_group",
      description: "Get a list of container groups in a specified subscription and resource group.",
      method: "GET",
      path: GROUPS,
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<ContainerGroupListResult> =>
            client.listContainerGroupsByResourceGroup(parsed.subscriptionId, {
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "container_groups_delete",
      description:
        "Delete the specified container group in the specified subscription and resource group.",
      method: "DELETE",
      path: GROUP,
      operationId: "ContainerGroups_Delete",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(
          groupKeySchema,
          input,
          async (parsed): Promise<ContainerGroup | undefined> =>
            client.deleteContainerGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.containerGroupName
            )
        ),
    },
    {
      name: "container_groups_get",
      description: "Gets the properties of the specified container group.",
      method: "GET",
      path: GROUP,
      operationId: "ContainerGroups_Get",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(
          groupKeySchema,
          input,
          async (parsed): Promise<ContainerGroup> =>
            client.getContainerGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.containerGroupName
            )
        ),
    },
    {
      name: "container_groups_create_or_update",
      description: "Create or update container groups with specified configurations.",
      method: "PUT",
      path: GROUP,
      operationId: "ContainerGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<ContainerGroup> =>
            client.createOrUpdateContainerGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.containerGroupName,
              parsed.body
            )
        ),
    },
    {
      name: "container_logs_list",
      description:
        "Get the logs for a specified container instance in a specified resource group and container group.",
      method: "GET",
      path: `${GROUP}/containers/{containerName}/logs`,
      operationId: "ContainerLogs_List",
      inputSchema: containerLogsSchema,
      handler: (input) =>
        run(
          containerLogsSchema,
          input,
          async (parsed): Promise<Logs> =>
            client.listContainerLogs(parsed.subscriptionId, {
              resourceGroupName: parsed.resourceGroupName,
              containerGroupName: parsed.containerGroupName,
              containerName: parsed.containerName,
              tail: parsed.tail,
            })
        ),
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
