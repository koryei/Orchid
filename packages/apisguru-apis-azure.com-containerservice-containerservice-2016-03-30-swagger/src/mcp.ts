import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ContainerService,
  type ContainerServiceListResult,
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

/** Semantic MCP server exposing every operation of the Azure Container Service Client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-containerservice-2016-03-30-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const ITEM_PATH = `${RESOURCE_GROUP_PATH}/{containerServiceName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2016-03-30");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const containerServiceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the container service in the specified subscription and resource group");

const sshPublicKeySchema = z.object({
  keyData: z.string().describe("Certificate public key in PEM format, with or without headers"),
});

const agentPoolProfileSchema = z.object({
  name: z.string().describe("Unique name of the agent pool profile"),
  dnsPrefix: z.string().describe("DNS prefix used to create the FQDN for the agent pool"),
  vmSize: z.string().describe("Size of agent VMs"),
  count: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Number of agents (VMs) hosting docker containers, 1 to 100"),
  fqdn: z.string().optional().describe("FQDN for the agent pool"),
});

const masterProfileSchema = z.object({
  dnsPrefix: z.string().describe("DNS prefix used to create the FQDN for the master"),
  count: z.union([z.literal(1), z.literal(3), z.literal(5)]).optional().describe("Number of masters"),
  fqdn: z.string().optional().describe("FQDN for the master"),
});

const orchestratorProfileSchema = z.object({
  orchestratorType: z.enum(["Swarm", "DCOS"]).describe("Orchestrator managing the cluster resources"),
});

const containerServicePropertiesSchema = z.object({
  masterProfile: masterProfileSchema,
  agentPoolProfiles: z.array(agentPoolProfileSchema).describe("Properties of the agent pool"),
  linuxProfile: z.object({
    adminUsername: z.string().describe("The administrator username for all Linux VMs"),
    ssh: z.object({ publicKeys: z.array(sshPublicKeySchema) }),
  }),
  orchestratorProfile: orchestratorProfileSchema.optional(),
  diagnosticsProfile: z
    .object({ vmDiagnostics: z.object({ enabled: z.boolean(), storageUri: z.string().optional() }) })
    .optional(),
  windowsProfile: z
    .object({ adminUsername: z.string(), adminPassword: z.string() })
    .optional(),
  provisioningState: z.string().optional(),
});

const containerServiceSchema = z.object({
  location: z.string().describe("Resource location"),
  tags: z.record(z.string()).optional().describe("Resource tags"),
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: containerServicePropertiesSchema.optional(),
});

const subscriptionScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    apiVersion: apiVersionSchema,
    body: containerServiceSchema.describe("Parameters supplied to the create or update operation"),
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
      name: "container_services_list",
      description:
        "Gets a list of container services in the specified subscription, returning properties of each " +
        `container service including state, orchestrator, number of masters and agents, and FQDNs from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "ContainerServices_List",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(subscriptionScopedSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.containerServicesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_services_list_by_resource_group",
      description:
        "Gets a list of container services in the specified subscription and resource group, returning " +
        `properties of each container service from GET ${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(resourceGroupScopedSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.containerServicesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_services_get",
      description:
        "Gets the properties of the specified container service in the specified subscription and " +
        `resource group from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "ContainerServices_Get",
      inputSchema: itemScopedSchema,
      handler: (input) =>
        run(itemScopedSchema, input, async (parsed): Promise<ContainerService> =>
          client.containerServicesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerServiceName: parsed.containerServiceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_services_create_or_update",
      description:
        "Creates or updates a container service with the specified configuration of orchestrator, " +
        `masters, and agents via PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerService> =>
          client.containerServicesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerServiceName: parsed.containerServiceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as ContainerService,
          })
        ),
    },
    {
      name: "container_services_delete",
      description:
        "Deletes the specified container service in the specified subscription and resource group via " +
        `DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "ContainerServices_Delete",
      inputSchema: itemScopedSchema,
      handler: (input) =>
        run(itemScopedSchema, input, async (parsed): Promise<undefined> =>
          client.containerServicesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerServiceName: parsed.containerServiceName,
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
