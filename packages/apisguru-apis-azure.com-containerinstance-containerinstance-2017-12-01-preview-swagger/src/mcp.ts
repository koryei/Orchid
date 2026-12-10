import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContainerGroup,
  type ContainerGroupListResult,
  type Logs,
  type OperationListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-containerinstance-containerinstance-2017-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription when omitted");
const resourceGroupName = z.string().min(1).max(90).describe("Name of an Azure Resource group");
const containerGroupName = z.string().min(1).describe("The name of the container group");
const containerName = z.string().min(1).describe("The name of the container instance");
const location = z.string().min(1).describe("The identifier for the physical Azure location");

const operationsSchema = z.object({}).strict();

const listGroupsSchema = z.object({ subscriptionId }).strict();

const usageSchema = z.object({ location, subscriptionId }).strict();

const listGroupsByResourceGroupSchema = z.object({ resourceGroupName, subscriptionId }).strict();

const groupPathSchema = z.object({ resourceGroupName, containerGroupName, subscriptionId }).strict();

const logsSchema = z
  .object({
    resourceGroupName,
    containerGroupName,
    containerName,
    subscriptionId,
    tail: z.number().int().nonnegative().optional().describe("Lines to show from the tail of the log"),
  })
  .strict();

const portSchema = z
  .object({
    port: z.number().int().min(1).max(65535),
    protocol: z.enum(["TCP", "UDP"]).optional(),
  })
  .strict();

const resourceRequirementsSchema = z
  .object({
    limits: z
      .object({
        cpu: z.number().optional(),
        memoryInGB: z.number().optional(),
      })
      .strict()
      .optional(),
    requests: z
      .object({
        cpu: z.number(),
        memoryInGB: z.number(),
      })
      .strict(),
  })
  .strict();

const containerSchema = z
  .object({
    name: z.string().min(1),
    properties: z
      .object({
        command: z.array(z.string()).optional(),
        environmentVariables: z
          .array(z.object({ name: z.string(), value: z.string() }).strict())
          .optional(),
        image: z.string().min(1).describe("The name of the image used to create the container instance"),
        ports: z.array(portSchema).optional(),
        resources: resourceRequirementsSchema,
        volumeMounts: z
          .array(
            z
              .object({
                mountPath: z.string(),
                name: z.string(),
                readOnly: z.boolean().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict(),
  })
  .strict();

const volumeSchema = z
  .object({
    name: z.string().min(1),
    azureFile: z
      .object({
        readOnly: z.boolean().optional(),
        shareName: z.string(),
        storageAccountKey: z.string().optional(),
        storageAccountName: z.string(),
      })
      .strict()
      .optional(),
    emptyDir: z.record(z.never()).optional(),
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

const containerGroupSchema = z
  .object({
    location: z.string().min(1).describe("The resource location"),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        containers: z.array(containerSchema).min(1),
        imageRegistryCredentials: z
          .array(z.object({ password: z.string().optional(), server: z.string(), username: z.string() }).strict())
          .optional(),
        ipAddress: z
          .object({
            ip: z.string().optional(),
            ports: z.array(portSchema),
            type: z.literal("Public"),
          })
          .strict()
          .optional(),
        osType: z.enum(["Windows", "Linux"]),
        restartPolicy: z.enum(["Always", "OnFailure", "Never"]).optional(),
        volumes: z.array(volumeSchema).optional(),
      })
      .strict(),
  })
  .strict();

const createOrUpdateSchema = containerGroupSchema
  .extend({ resourceGroupName, containerGroupName, subscriptionId })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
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
      description: "List the operations for the Azure Container Instance service.",
      method: "GET",
      path: "/providers/Microsoft.ContainerInstance/operations",
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (): Promise<OperationListResult> => client.listOperations()),
    },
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
          async (parsed): Promise<ContainerGroupListResult> => client.listContainerGroups(parsed.subscriptionId)
        ),
    },
    {
      name: "container_group_usage_list",
      description: "Get the usage for a subscription in a physical Azure location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages",
      operationId: "ContainerGroupUsage_List",
      inputSchema: usageSchema,
      handler: (input) =>
        run(
          usageSchema,
          input,
          async (parsed): Promise<UsageListResult> => client.listUsage(parsed.location, parsed.subscriptionId)
        ),
    },
    {
      name: "container_groups_list_by_resource_group",
      description: "Get a list of container groups in a specified subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups",
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: listGroupsByResourceGroupSchema,
      handler: (input) =>
        run(
          listGroupsByResourceGroupSchema,
          input,
          async (parsed): Promise<ContainerGroupListResult> =>
            client.listContainerGroupsByResourceGroup(parsed.resourceGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "container_groups_delete",
      description: "Delete the specified container group in the specified subscription and resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      operationId: "ContainerGroups_Delete",
      inputSchema: groupPathSchema,
      handler: (input) =>
        run(groupPathSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.deleteContainerGroup(
            parsed.resourceGroupName,
            parsed.containerGroupName,
            parsed.subscriptionId
          );
          return { deleted: true };
        }),
    },
    {
      name: "container_groups_get",
      description: "Gets the properties of the specified container group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      operationId: "ContainerGroups_Get",
      inputSchema: groupPathSchema,
      handler: (input) =>
        run(groupPathSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.getContainerGroup(parsed.resourceGroupName, parsed.containerGroupName, parsed.subscriptionId)
        ),
    },
    {
      name: "container_groups_create_or_update",
      description: "Create or update container groups with specified configurations.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}",
      operationId: "ContainerGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerGroup> => {
          const body: ContainerGroup = {
            location: parsed.location,
            tags: parsed.tags,
            properties: parsed.properties,
          };
          return client.createOrUpdateContainerGroup(
            parsed.resourceGroupName,
            parsed.containerGroupName,
            body,
            parsed.subscriptionId
          );
        }),
    },
    {
      name: "container_logs_list",
      description: "Get the logs for a specified container instance in a specified resource group and container group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups/{containerGroupName}/containers/{containerName}/logs",
      operationId: "ContainerLogs_List",
      inputSchema: logsSchema,
      handler: (input) =>
        run(logsSchema, input, async (parsed): Promise<Logs> =>
          client.listContainerLogs(
            parsed.resourceGroupName,
            parsed.containerGroupName,
            parsed.containerName,
            { tail: parsed.tail, subscriptionId: parsed.subscriptionId }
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
