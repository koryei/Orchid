import { z } from "zod";
import {
  ApiError,
  CONTAINER_SERVICE_VM_SIZES,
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

/** Semantic MCP server exposing every operation of the Azure Container Service Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservices-containerservice-2017-01-31-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const CONTAINER_SERVICE_BASE = `${RESOURCE_GROUP_BASE}/{containerServiceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-01-31)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const containerServiceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The name of the container service in the specified subscription and resource group");

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerServiceParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().min(1).max(100).describe("Number of agents (VMs) to host docker containers"),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the FQDN for the agent pool"),
    fqdn: z.string().min(1).optional().describe("FQDN for the agent pool"),
    name: z.string().min(1).describe("Unique name of the agent pool profile"),
    vmSize: z.enum(CONTAINER_SERVICE_VM_SIZES).describe("Size of agent VMs"),
  })
  .strict();

const sshPublicKeySchema = z
  .object({ keyData: z.string().min(1).describe("Certificate public key in PEM format") })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().min(1).describe("The administrator username to use for Linux VMs"),
    ssh: z
      .object({ publicKeys: z.array(sshPublicKeySchema).min(1) })
      .strict()
      .describe("SSH configuration for Linux-based VMs"),
  })
  .strict();

const masterProfileSchema = z
  .object({
    count: z.union([z.literal(1), z.literal(3), z.literal(5)]).optional().describe("Number of masters (VMs)"),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the FQDN for the master"),
    fqdn: z.string().min(1).optional().describe("FQDN for the master"),
  })
  .strict();

const orchestratorProfileSchema = z
  .object({
    orchestratorType: z
      .enum(["Swarm", "DCOS", "Custom", "Kubernetes"])
      .describe("The orchestrator used to manage cluster resources"),
  })
  .strict();

const customProfileSchema = z
  .object({ orchestrator: z.string().min(1).describe("The name of the custom orchestrator to use") })
  .strict();

const vmDiagnosticsSchema = z
  .object({
    enabled: z.boolean().describe("Whether the VM diagnostic agent is provisioned on the VM"),
    storageUri: z.string().min(1).optional().describe("The URI of the storage account where diagnostics are stored"),
  })
  .strict();

const diagnosticsProfileSchema = z
  .object({ vmDiagnostics: vmDiagnosticsSchema })
  .strict();

const servicePrincipalProfileSchema = z
  .object({
    clientId: z.string().min(1).describe("The ID for the service principal"),
    secret: z.string().min(1).describe("The secret password associated with the service principal"),
  })
  .strict();

const windowsProfileSchema = z
  .object({
    adminPassword: z.string().min(12).max(123).describe("The administrator password to use for Windows VMs"),
    adminUsername: z.string().min(1).describe("The administrator username to use for Windows VMs"),
  })
  .strict();

const containerServicePropertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolProfileSchema).min(1),
    customProfile: customProfileSchema.optional(),
    diagnosticsProfile: diagnosticsProfileSchema.optional(),
    linuxProfile: linuxProfileSchema,
    masterProfile: masterProfileSchema,
    orchestratorProfile: orchestratorProfileSchema.optional(),
    provisioningState: z.string().min(1).optional(),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
    windowsProfile: windowsProfileSchema.optional(),
  })
  .strict();

const containerServiceSchema = z
  .object({
    id: z.string().min(1).optional(),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().min(1).optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().min(1).optional(),
    properties: containerServicePropertiesSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    containerService: containerServiceSchema,
    apiVersion: apiVersionSchema,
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
      description: "Gets a list of container services in the specified subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "ContainerServices_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listContainerServices({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "container_services_list_by_resource_group",
      description: "Gets a list of container services in the specified subscription and resource group.",
      method: "GET",
      path: RESOURCE_GROUP_BASE,
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "container_services_get",
      description: "Gets the properties of the specified container service.",
      method: "GET",
      path: CONTAINER_SERVICE_BASE,
      operationId: "ContainerServices_Get",
      inputSchema: containerServiceParamsSchema,
      handler: (input) =>
        run(containerServiceParamsSchema, input, async (parsed): Promise<ContainerService> =>
          client.getContainerService(
            {
              resourceGroupName: parsed.resourceGroupName,
              containerServiceName: parsed.containerServiceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "container_services_create_or_update",
      description: "Creates or updates a container service (long running operation).",
      method: "PUT",
      path: CONTAINER_SERVICE_BASE,
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerService> => {
          const body: ContainerService = parsed.containerService;
          return client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              containerServiceName: parsed.containerServiceName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "container_services_delete",
      description: "Deletes the specified container service (long running operation).",
      method: "DELETE",
      path: CONTAINER_SERVICE_BASE,
      operationId: "ContainerServices_Delete",
      inputSchema: containerServiceParamsSchema,
      handler: (input) =>
        run(containerServiceParamsSchema, input, async (parsed): Promise<null> => {
          await client.deleteContainerService(
            {
              resourceGroupName: parsed.resourceGroupName,
              containerServiceName: parsed.containerServiceName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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
