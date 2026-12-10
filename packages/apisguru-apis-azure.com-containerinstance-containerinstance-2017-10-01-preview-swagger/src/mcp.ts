import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ContainerGroup,
  type ContainerGroupListResult,
  type Logs,
  type OperationListResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-containerinstance-containerinstance-2017-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.ContainerInstance/operations";
const GROUPS_BY_SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUPS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerInstance/containerGroups";
const GROUP_PATH = `${GROUPS_PATH}/{containerGroupName}`;
const LOGS_PATH = `${GROUP_PATH}/containers/{containerName}/logs`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-10-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupSchema = z.string().min(1).describe("The name of the resource group");

const containerGroupNameSchema = z.string().min(1).describe("The name of the container group");

const containerNameSchema = z.string().min(1).describe("The name of the container instance");

const portSchema = z.object({ port: z.number().int(), protocol: z.enum(["TCP", "UDP"]).optional() });

const resourceRequirementsSchema = z.object({
  requests: z.object({ cpu: z.number(), memoryInGB: z.number() }),
  limits: z.object({ cpu: z.number().optional(), memoryInGB: z.number().optional() }).optional(),
});

const containerGroupBodySchema = z
  .object({
    location: z.string().min(1).describe("The resource location"),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    tags: z.record(z.string(), z.string()).optional(),
    properties: z.object({
      containers: z.array(
        z.object({
          name: z.string().min(1),
          properties: z.object({
            image: z.string().min(1),
            command: z.array(z.string()).optional(),
            environmentVariables: z.array(z.object({ name: z.string(), value: z.string() })).optional(),
            ports: z.array(portSchema).optional(),
            resources: resourceRequirementsSchema,
            volumeMounts: z
              .array(z.object({ name: z.string(), mountPath: z.string(), readOnly: z.boolean().optional() }))
              .optional(),
          }),
        })
      ),
      osType: z.enum(["Windows", "Linux"]),
      restartPolicy: z.enum(["Always", "OnFailure", "Never"]).optional(),
      ipAddress: z
        .object({ ip: z.string().optional(), type: z.literal("Public"), ports: z.array(portSchema) })
        .optional(),
      imageRegistryCredentials: z
        .array(z.object({ server: z.string(), username: z.string(), password: z.string().optional() }))
        .optional(),
      volumes: z
        .array(
          z.object({
            name: z.string().min(1),
            azureFile: z
              .object({
                shareName: z.string(),
                storageAccountName: z.string(),
                storageAccountKey: z.string().optional(),
                readOnly: z.boolean().optional(),
              })
              .optional(),
            emptyDir: z.record(z.string(), z.unknown()).optional(),
          })
        )
        .optional(),
    }),
  })
  .describe("The container group configuration to create or update");

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const resourceGroupParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerGroupParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupSchema,
    containerGroupName: containerGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupSchema,
    containerGroupName: containerGroupNameSchema,
    containerGroup: containerGroupBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const logsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupSchema,
    containerGroupName: containerGroupNameSchema,
    containerName: containerNameSchema,
    tail: z.number().int().nonnegative().optional().describe("Lines to show from the tail of the log"),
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
      description:
        "Lists the operations for the Azure Container Instance service from GET /providers/Microsoft.ContainerInstance/operations.",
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
        "Lists every container group of a subscription, including containers, restart policy, IP address and state, " +
        `from GET ${GROUPS_BY_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: GROUPS_BY_SUBSCRIPTION_PATH,
      operationId: "ContainerGroups_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "container_groups_list_by_resource_group",
      description: `Lists every container group of one resource group from GET ${GROUPS_PATH}.`,
      method: "GET",
      path: GROUPS_PATH,
      operationId: "ContainerGroups_ListByResourceGroup",
      inputSchema: resourceGroupParamsSchema,
      handler: (input) =>
        run(resourceGroupParamsSchema, input, async (parsed): Promise<ContainerGroupListResult> =>
          client.containerGroupsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_groups_get",
      description: `Gets the properties of one container group from GET ${GROUP_PATH}.`,
      method: "GET",
      path: GROUP_PATH,
      operationId: "ContainerGroups_Get",
      inputSchema: containerGroupParamsSchema,
      handler: (input) =>
        run(containerGroupParamsSchema, input, async (parsed): Promise<ContainerGroup> =>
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
      description: `Creates or updates a container group with the given configuration via PUT ${GROUP_PATH}.`,
      method: "PUT",
      path: GROUP_PATH,
      operationId: "ContainerGroups_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerGroup> =>
          client.containerGroupsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            containerGroup: parsed.containerGroup as ContainerGroup,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_groups_delete",
      description: `Deletes a container group via DELETE ${GROUP_PATH}; a 204 response serializes as null.`,
      method: "DELETE",
      path: GROUP_PATH,
      operationId: "ContainerGroups_Delete",
      inputSchema: containerGroupParamsSchema,
      handler: (input) =>
        run(containerGroupParamsSchema, input, async (parsed): Promise<ContainerGroup | undefined> =>
          client.containerGroupsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerGroupName: parsed.containerGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_logs_list",
      description: `Gets the logs of one container instance from GET ${LOGS_PATH}.`,
      method: "GET",
      path: LOGS_PATH,
      operationId: "ContainerLogs_List",
      inputSchema: logsSchema,
      handler: (input) =>
        run(logsSchema, input, async (parsed): Promise<Logs> =>
          client.containerLogsList({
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
