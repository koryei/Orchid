import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContainerExecRequest,
  type ContainerExecResponse,
  type ContainerGroup,
  type ContainerGroupListResult,
  type ContainerGroupProperties,
  type ContainerLogsListParams,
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

/** Semantic MCP server exposing every operation of the ACI management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerinstance-containerinstance-2018-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const SUBSCRIPTION_CONTAINER_GROUPS_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups";
const USAGES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/locations/{location}/usages";
const RESOURCE_GROUP_CONTAINER_GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const CONTAINER_GROUP_PATH = `${RESOURCE_GROUP_CONTAINER_GROUPS_PATH}/{containerGroupName}`;
const CONTAINER_PATH = `${CONTAINER_GROUP_PATH}/containers/{containerName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-02-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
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
  .describe("Lines to show from the tail of the logs; all logs up to 4mb when omitted");

const tagsSchema = z.record(z.string()).describe("The resource tags");

const containerGroupBodySchema = z
  .record(z.unknown())
  .describe(
    "The container group resource payload: location, tags and properties " +
      "(containers, osType, restartPolicy, ipAddress, imageRegistryCredentials, volumes)"
  );

const resourceBodySchema = z
  .record(z.unknown())
  .describe("The container group resource with just the tags to be updated");

const execRequestBodySchema = z
  .object({
    command: z.string().optional().describe("The command to be executed"),
    terminalSize: z
      .object({
        cols: z.number().int().positive().optional().describe("The column size of the terminal"),
        rows: z.number().int().positive().optional().describe("The row size of the terminal"),
      })
      .strict()
      .optional()
      .describe("The size of the terminal"),
  })
  .strict()
  .describe("The request for the exec command");

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const usagesListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupListSchema = z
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

const containerGroupUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    apiVersion: apiVersionSchema,
    tags: tagsSchema,
  })
  .strict();

const containerGroupCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    apiVersion: apiVersionSchema,
    body: containerGroupBodySchema,
  })
  .strict();

const execSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    apiVersion: apiVersionSchema,
    body: execRequestBodySchema,
  })
  .strict();

const logsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    apiVersion: apiVersionSchema,
    tail: tailSchema,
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

function errorMessage(error: unknown): McpToolResult {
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
    return errorMessage(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorMessage(error);
  }
}

function asContainerGroup(body: Record<string, unknown>): ContainerGroup {
  return body as unknown as ContainerGroup;
}

function asResource(tags: Record<string, string>): Resource {
  return { tags };
}

function asExecRequest(body: z.infer<typeof execRequestBodySchema>): ContainerExecRequest {
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists the operations for the Azure Container Instance service from GET " + `${OPERATIONS_PATH}.`,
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
        "Lists every container group in the subscription with containers, registry credentials, " +
        `restart policy, IP address, OS type, state and volumes from GET ${SUBSCRIPTION_CONTAINER_GROUPS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_CONTAINER_GROUPS_PATH,
      operationId: "ContainerGroups_List",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_group_usage_list",
      description:
        "Gets the usage for a subscription in a location from GET " + `${USAGES_PATH}.`,
      method: "GET",
      path: USAGES_PATH,
      operationId: "ContainerGroupUsage_List",
      inputSchema: usagesListSchema,
      handler: (input) =>
        run(usagesListSchema, input, async (parsed): Promise<UsageListResult> =>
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
        "Lists container groups in a subscription and resource group from GET " +
        `${RESOURCE_GROUP_CONTAINER_GROUPS_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_CONTAINER_GROUPS_PATH,
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: resourceGroupListSchema,
      handler: (input) =>
        run(resourceGroupListSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_groups_get",
      description: "Gets the properties of a container group from GET " + `${CONTAINER_GROUP_PATH}.`,
      method: "GET",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_Get",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(containerGroupSchema, input, async (parsed): Promise<ContainerGroup> =>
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
      description:
        "Creates or updates a container group with the supplied configuration from PUT " +
        `${CONTAINER_GROUP_PATH}.`,
      method: "PUT",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_CreateOrUpdate",
      inputSchema: containerGroupCreateSchema,
      handler: (input) =>
        run(containerGroupCreateSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.containerGroupsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
            body: asContainerGroup(parsed.body),
          })
        ),
    },
    {
      name: "container_groups_update",
      description: "Updates container group tags with the specified values from PATCH " + `${CONTAINER_GROUP_PATH}.`,
      method: "PATCH",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_Update",
      inputSchema: containerGroupUpdateSchema,
      handler: (input) =>
        run(containerGroupUpdateSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.containerGroupsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
            body: asResource(parsed.tags),
          })
        ),
    },
    {
      name: "container_groups_delete",
      description: "Deletes a container group from DELETE " + `${CONTAINER_GROUP_PATH}.`,
      method: "DELETE",
      path: CONTAINER_GROUP_PATH,
      operationId: "ContainerGroups_Delete",
      inputSchema: containerGroupSchema,
      handler: (input) =>
        run(containerGroupSchema, input, async (parsed): Promise<ContainerGroup | undefined> =>
          client.containerGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "start_container_launch_exec",
      description:
        "Starts an exec command in a container instance from POST " + `${CONTAINER_PATH}/exec.`,
      method: "POST",
      path: `${CONTAINER_PATH}/exec`,
      operationId: "StartContainer_LaunchExec",
      inputSchema: execSchema,
      handler: (input) =>
        run(execSchema, input, async (parsed): Promise<ContainerExecResponse> =>
          client.startContainerLaunchExec({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            containerName: parsed.containerName,
            apiVersion: parsed.apiVersion,
            body: asExecRequest(parsed.body),
          })
        ),
    },
    {
      name: "container_logs_list",
      description:
        "Gets the logs of a container instance, optionally tailing N lines, from GET " +
        `${CONTAINER_PATH}/logs.`,
      method: "GET",
      path: `${CONTAINER_PATH}/logs`,
      operationId: "ContainerLogs_List",
      inputSchema: logsSchema,
      handler: (input) =>
        run(logsSchema, input, async (parsed): Promise<Logs> => {
          const params: ContainerLogsListParams = {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            containerName: parsed.containerName,
            apiVersion: parsed.apiVersion,
            tail: parsed.tail,
          };
          return client.containerLogsList(params);
        }),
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

export type { ClientOptions, ContainerGroupProperties };
