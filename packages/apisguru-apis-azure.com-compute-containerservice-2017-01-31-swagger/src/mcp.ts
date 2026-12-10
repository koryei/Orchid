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

/** Semantic MCP server exposing every operation of the Azure Container Service client. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-containerservice-2017-01-31-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices";
const LIST_BY_RG_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client Api Version query parameter, e.g. 2017-01-31");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const containerServiceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the container service in the specified subscription and resource group");

const sshPublicKeySchema = z
  .object({
    keyData: z
      .string()
      .min(1)
      .describe(
        "Certificate public key used to authenticate with VMs through SSH. The certificate must be in PEM format with or without headers."
      ),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z
      .string()
      .regex(/^[a-z][a-z0-9_-]*$/)
      .describe("The administrator username to use for Linux VMs"),
    ssh: z
      .object({ publicKeys: z.array(sshPublicKeySchema).min(1) })
      .strict()
      .describe("SSH configuration for Linux-based VMs running on Azure"),
  })
  .strict();

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().min(1).max(100).describe("Number of agents (VMs) to host docker containers"),
    dnsPrefix: z.string().min(1).describe("DNS prefix to be used to create the FQDN for the agent pool"),
    fqdn: z.string().optional().describe("FQDN for the agent pool"),
    name: z.string().min(1).describe("Unique name of the agent pool profile"),
    vmSize: z.string().min(1).describe("Size of agent VMs"),
  })
  .strict();

const masterProfileSchema = z
  .object({
    count: z
      .union([z.literal(1), z.literal(3), z.literal(5)])
      .optional()
      .describe("Number of masters (VMs) in the container service cluster. Allowed values are 1, 3, and 5."),
    dnsPrefix: z.string().min(1).describe("DNS prefix to be used to create the FQDN for master"),
    fqdn: z.string().optional().describe("FQDN for the master"),
  })
  .strict();

const orchestratorProfileSchema = z
  .object({
    orchestratorType: z
      .enum(["Swarm", "DCOS", "Custom", "Kubernetes"])
      .describe("The orchestrator to use to manage container service cluster resources"),
  })
  .strict();

const customProfileSchema = z
  .object({ orchestrator: z.string().min(1).describe("The name of the custom orchestrator to use") })
  .strict();

const vmDiagnosticsSchema = z
  .object({
    enabled: z.boolean().describe("Whether the VM diagnostic agent is provisioned on the VM"),
    storageUri: z.string().optional().describe("The URI of the storage account where diagnostics are stored"),
  })
  .strict();

const diagnosticsProfileSchema = z.object({ vmDiagnostics: vmDiagnosticsSchema }).strict();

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
    agentPoolProfiles: z.array(agentPoolProfileSchema).min(1).describe("Properties of the agent pool"),
    customProfile: customProfileSchema.optional(),
    diagnosticsProfile: diagnosticsProfileSchema.optional(),
    linuxProfile: linuxProfileSchema,
    masterProfile: masterProfileSchema,
    orchestratorProfile: orchestratorProfileSchema.optional(),
    provisioningState: z
      .string()
      .optional()
      .describe("The current deployment or provisioning state, which only appears in the response"),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
    windowsProfile: windowsProfileSchema.optional(),
  })
  .strict();

const containerServiceSchema = z
  .object({
    id: z.string().optional().describe("Resource Id"),
    location: z.string().min(1).describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    properties: containerServicePropertiesSchema.optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listByResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceSchema = z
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
    body: containerServiceSchema.describe("Parameters supplied to the Create or Update a Container Service operation"),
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
        "Gets a list of container services in the specified subscription, including state, orchestrator, number of masters and agents, and FQDNs of masters and agents " +
        `from GET ${LIST_PATH}.`,
      method: "GET",
      path: LIST_PATH,
      operationId: "ContainerServices_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.containerServicesList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_services_list_by_resource_group",
      description:
        "Gets a list of container services in the specified subscription and resource group " +
        `from GET ${LIST_BY_RG_PATH}.`,
      method: "GET",
      path: LIST_BY_RG_PATH,
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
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
        "Gets the properties of the specified container service in the specified subscription and resource group " +
        `from GET ${SERVICE_PATH}.`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "ContainerServices_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ContainerService> =>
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
        "Creates or updates a container service with the specified configuration of orchestrator, masters, and agents " +
        `from PUT ${SERVICE_PATH}.`,
      method: "PUT",
      path: SERVICE_PATH,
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
        "Deletes the specified container service in the specified subscription and resource group " +
        `from DELETE ${SERVICE_PATH}.`,
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "ContainerServices_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ContainerService | undefined> =>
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
