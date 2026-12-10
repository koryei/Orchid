import { z } from "zod";
import {
  ApiError,
  ContainerInstanceClient,
  type CachedImagesListResult,
  type CapabilitiesListResult,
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

/** Semantic MCP server exposing every operation of the Container Instance API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerinstance-containerinstance-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const containerGroupNameSchema = z.string().min(1).describe("The name of the container group.");
const containerNameSchema = z.string().min(1).describe("The name of the container instance.");
const locationSchema = z.string().min(1).describe("The identifier for the physical Azure location.");

const groupKeyShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  containerGroupName: containerGroupNameSchema,
};

const jsonObjectSchema = z.record(z.unknown());

const tagsResourceSchema: z.ZodType<Resource> = z
  .object({
    id: z.string().optional().describe("The resource id."),
    location: z.string().optional().describe("The resource location."),
    name: z.string().optional().describe("The resource name."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    type: z.string().optional().describe("The resource type."),
  })
  .strict();

const containerGroupBodySchema: z.ZodType<ContainerGroup> = z
  .object({
    id: z.string().optional().describe("The resource id."),
    location: z.string().optional().describe("The resource location."),
    name: z.string().optional().describe("The resource name."),
    tags: z.record(z.string()).optional().describe("The resource tags."),
    type: z.string().optional().describe("The resource type."),
    identity: jsonObjectSchema.optional().describe("Identity for the container group."),
    properties: jsonObjectSchema
      .optional()
      .describe("The container group properties (containers, osType, ipAddress, volumes, ...)."),
  })
  .strict();

const execRequestBodySchema: z.ZodType<ContainerExecRequest> = z
  .object({
    command: z.string().optional().describe("The command to be executed."),
    terminalSize: z
      .object({
        cols: z.number().int().optional().describe("The column size of the terminal."),
        rows: z.number().int().optional().describe("The row size of the terminal."),
      })
      .strict()
      .optional()
      .describe("The size of the terminal."),
  })
  .strict();

const emptySchema = z.object({}).strict();
const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();
const locationSchemaObj = z
  .object({ subscriptionId: subscriptionIdSchema, location: locationSchema })
  .strict();
const groupKeySchema = z.object(groupKeyShape).strict();
const createOrUpdateSchema = z
  .object({ ...groupKeyShape, body: containerGroupBodySchema.describe("The container group to create.") })
  .strict();
const updateSchema = z
  .object({ ...groupKeyShape, body: tagsResourceSchema.describe("The container group resource with tags.") })
  .strict();
const execSchema = z
  .object({
    ...groupKeyShape,
    containerName: containerNameSchema,
    body: execRequestBodySchema.describe("The request for the exec command."),
  })
  .strict();
const logsSchema = z
  .object({
    ...groupKeyShape,
    containerName: containerNameSchema,
    tail: z
      .number()
      .int()
      .nonnegative()
      .optional()
      .describe("The number of lines to show from the tail of the log."),
  })
  .strict();
const serviceAssociationLinkSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    virtualNetworkName: z.string().min(1).describe("The name of the virtual network."),
    subnetName: z.string().min(1).describe("The name of the subnet."),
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
      name: "operations_list",
      description: "Lists the operations available for the Azure Container Instance service.",
      method: "GET",
      path: "/providers/Microsoft.ContainerInstance/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
    {
      name: "container_groups_list",
      description: "Lists the container groups in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups",
      operationId: "ContainerGroups_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ContainerGroupListResult> => client.listContainerGroups(parsed.subscriptionId)
        ),
    },
    {
      name: "cached_images_list",
      description: "Lists the cached images for a subscription in a region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/cachedImages",
      operationId: "ListCachedImages",
      inputSchema: locationSchemaObj,
      handler: (input) =>
        run(
          locationSchemaObj,
          input,
          async (parsed): Promise<CachedImagesListResult> =>
            client.listCachedImages(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "capabilities_list",
      description: "Lists the CPU, memory and GPU capabilities of a region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/capabilities",
      operationId: "ListCapabilities",
      inputSchema: locationSchemaObj,
      handler: (input) =>
        run(
          locationSchemaObj,
          input,
          async (parsed): Promise<CapabilitiesListResult> =>
            client.listCapabilities(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "container_group_usage_list",
      description: "Gets the usage for a subscription in a region.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
      operationId: "ContainerGroupUsage_List",
      inputSchema: locationSchemaObj,
      handler: (input) =>
        run(
          locationSchemaObj,
          input,
          async (parsed): Promise<UsageListResult> => client.listUsages(parsed.subscriptionId, parsed.location)
        ),
    },
    {
      name: "container_groups_list_by_resource_group",
      description: "Lists the container groups in the specified subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
          .strict();
        return run(
          schema,
          input,
          async (parsed): Promise<ContainerGroupListResult> =>
            client.listContainerGroupsByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        );
      },
    },
    {
      name: "container_groups_get",
      description: "Gets the properties of the specified container group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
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
      description: "Creates or updates a container group with the specified configuration.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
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
      name: "container_groups_update",
      description: "Updates the tags of a container group.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      operationId: "ContainerGroups_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(
          updateSchema,
          input,
          async (parsed): Promise<ContainerGroup> =>
            client.updateContainerGroup(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.containerGroupName,
              parsed.body
            )
        ),
    },
    {
      name: "container_groups_delete",
      description: "Deletes the specified container group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      operationId: "ContainerGroups_Delete",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteContainerGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.containerGroupName
          );
          return null;
        }),
    },
    {
      name: "container_execute_command",
      description: "Executes a command in a specific container instance.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/exec",
      operationId: "Container_ExecuteCommand",
      inputSchema: execSchema,
      handler: (input) =>
        run(
          execSchema,
          input,
          async (parsed): Promise<ContainerExecResponse> =>
            client.executeCommand(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.containerGroupName,
              parsed.containerName,
              parsed.body
            )
        ),
    },
    {
      name: "container_list_logs",
      description: "Gets the logs for a specified container instance.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
      operationId: "Container_ListLogs",
      inputSchema: logsSchema,
      handler: (input) =>
        run(
          logsSchema,
          input,
          async (parsed): Promise<Logs> =>
            client.listLogs(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.containerGroupName,
              parsed.containerName,
              { tail: parsed.tail }
            )
        ),
    },
    {
      name: "container_groups_restart",
      description: "Restarts all containers in a container group in place.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/restart",
      operationId: "ContainerGroups_Restart",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<null> => {
          await client.restartContainerGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.containerGroupName
          );
          return null;
        }),
    },
    {
      name: "container_groups_start",
      description: "Starts all containers in a container group.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/start",
      operationId: "ContainerGroups_Start",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<null> => {
          await client.startContainerGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.containerGroupName
          );
          return null;
        }),
    },
    {
      name: "container_groups_stop",
      description: "Stops all containers in a container group and deallocates compute resources.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/stop",
      operationId: "ContainerGroups_Stop",
      inputSchema: groupKeySchema,
      handler: (input) =>
        run(groupKeySchema, input, async (parsed): Promise<null> => {
          await client.stopContainerGroup(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.containerGroupName
          );
          return null;
        }),
    },
    {
      name: "service_association_link_delete",
      description: "Deletes the container instance service association link for a subnet.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}/subnets/{subnetName}/providers/Microsoft.ContainerInstance/serviceAssociationLinks/default",
      operationId: "ServiceAssociationLink_Delete",
      inputSchema: serviceAssociationLinkSchema,
      handler: (input) =>
        run(serviceAssociationLinkSchema, input, async (parsed): Promise<null> => {
          await client.deleteServiceAssociationLink(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.virtualNetworkName,
            parsed.subnetName
          );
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
