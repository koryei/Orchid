import { z } from "zod";
import {
  ApiError,
  ContainerServiceClient,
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

/** Semantic MCP server exposing every operation of the Azure Container Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-containerservice-2016-09-30-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const containerServiceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the container service in the specified subscription and resource group.");

const vmSizeSchema = z
  .enum([
    "Standard_A0",
    "Standard_A1",
    "Standard_A2",
    "Standard_A3",
    "Standard_A4",
    "Standard_A5",
    "Standard_A6",
    "Standard_A7",
    "Standard_A8",
    "Standard_A9",
    "Standard_A10",
    "Standard_A11",
    "Standard_D1",
    "Standard_D2",
    "Standard_D3",
    "Standard_D4",
    "Standard_D11",
    "Standard_D12",
    "Standard_D13",
    "Standard_D14",
    "Standard_D1_v2",
    "Standard_D2_v2",
    "Standard_D3_v2",
    "Standard_D4_v2",
    "Standard_D5_v2",
    "Standard_D11_v2",
    "Standard_D12_v2",
    "Standard_D13_v2",
    "Standard_D14_v2",
    "Standard_G1",
    "Standard_G2",
    "Standard_G3",
    "Standard_G4",
    "Standard_G5",
    "Standard_DS1",
    "Standard_DS2",
    "Standard_DS3",
    "Standard_DS4",
    "Standard_DS11",
    "Standard_DS12",
    "Standard_DS13",
    "Standard_DS14",
    "Standard_GS1",
    "Standard_GS2",
    "Standard_GS3",
    "Standard_GS4",
    "Standard_GS5",
  ])
  .describe("Size of agent VMs.");

const agentPoolProfileSchema = z
  .object({
    name: z.string().min(1).describe("Unique name of the agent pool profile."),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the FQDN for the agent pool."),
    count: z.number().int().min(1).max(100).describe("Number of agents (VMs) to host docker containers."),
    vmSize: vmSizeSchema,
    fqdn: z.string().optional().describe("FQDN for the agent pool (server assigned)."),
  })
  .strict();

const sshPublicKeySchema = z
  .object({
    keyData: z.string().min(1).describe("Certificate public key used to authenticate with VMs through SSH."),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z
      .string()
      .regex(/^[a-z][a-z0-9_-]*$/)
      .describe("The administrator username to use for Linux VMs."),
    ssh: z
      .object({ publicKeys: z.array(sshPublicKeySchema).min(1).describe("SSH public keys.") })
      .strict()
      .describe("SSH configuration for Linux-based VMs."),
  })
  .strict();

const masterProfileSchema = z
  .object({
    count: z.union([z.literal(1), z.literal(3), z.literal(5)]).optional().describe("Number of masters."),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the FQDN for the master."),
    fqdn: z.string().optional().describe("FQDN for the master (server assigned)."),
  })
  .strict();

const orchestratorProfileSchema = z
  .object({
    orchestratorType: z
      .enum(["Swarm", "DCOS", "Custom", "Kubernetes"])
      .describe("The orchestrator to use to manage container service cluster resources."),
  })
  .strict();

const customProfileSchema = z
  .object({ orchestrator: z.string().min(1).describe("The name of the custom orchestrator to use.") })
  .strict();

const vmDiagnosticsSchema = z
  .object({
    enabled: z.boolean().describe("Whether the VM diagnostic agent is provisioned on the VM."),
    storageUri: z.string().optional().describe("The URI of the storage account where diagnostics are stored."),
  })
  .strict();

const diagnosticsProfileSchema = z
  .object({ vmDiagnostics: vmDiagnosticsSchema })
  .strict();

const servicePrincipalProfileSchema = z
  .object({
    clientId: z.string().min(1).describe("The ID for the service principal."),
    secret: z.string().min(1).describe("The secret password associated with the service principal."),
  })
  .strict();

const windowsProfileSchema = z
  .object({
    adminUsername: z.string().min(1).describe("The administrator username to use for Windows VMs."),
    adminPassword: z.string().min(12).max(123).describe("The administrator password to use for Windows VMs."),
  })
  .strict();

const containerServicePropertiesSchema = z
  .object({
    masterProfile: masterProfileSchema.describe("Properties of the master profile."),
    agentPoolProfiles: z.array(agentPoolProfileSchema).min(1).describe("Properties of the agent pool."),
    linuxProfile: linuxProfileSchema.describe("Properties for Linux VMs in the cluster."),
    orchestratorProfile: orchestratorProfileSchema.optional().describe("Orchestrator profile."),
    customProfile: customProfileSchema.optional().describe("Custom orchestrator profile."),
    diagnosticsProfile: diagnosticsProfileSchema.optional().describe("Diagnostics profile."),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional().describe("Service principal profile."),
    windowsProfile: windowsProfileSchema.optional().describe("Windows VM profile."),
    provisioningState: z.string().optional().describe("The current deployment or provisioning state."),
  })
  .strict();

const containerServiceSchema: z.ZodType<ContainerService> = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    id: z.string().optional().describe("Resource Id."),
    name: z.string().optional().describe("Resource name."),
    type: z.string().optional().describe("Resource type."),
    properties: containerServicePropertiesSchema.optional().describe("Container service properties."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const containerServiceKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
  })
  .strict();

const containerServiceCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    body: containerServiceSchema.describe("Parameters supplied to the Create or Update a Container Service operation."),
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
export function createMcpTools(client: ContainerServiceClient): readonly McpTool[] {
  return [
    {
      name: "container_services_list",
      description: "Gets a list of container services in the specified subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      operationId: "ContainerServices_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listContainerServices(parsed.subscriptionId)
        ),
    },
    {
      name: "container_services_list_by_resource_group",
      description: "Gets a list of container services in the specified subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listContainerServicesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "container_services_delete",
      description: "Deletes the specified container service in the specified subscription and resource group.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_Delete",
      inputSchema: containerServiceKeySchema,
      handler: (input) =>
        run(containerServiceKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteContainerService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.containerServiceName
          );
          return null;
        }),
    },
    {
      name: "container_services_get",
      description: "Gets the properties of the specified container service.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_Get",
      inputSchema: containerServiceKeySchema,
      handler: (input) =>
        run(containerServiceKeySchema, input, async (parsed): Promise<ContainerService> =>
          client.getContainerService(parsed.subscriptionId, parsed.resourceGroupName, parsed.containerServiceName)
        ),
    },
    {
      name: "container_services_create_or_update",
      description: "Creates or updates a container service with the specified configuration.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: containerServiceCreateSchema,
      handler: (input) =>
        run(containerServiceCreateSchema, input, async (parsed): Promise<ContainerService> =>
          client.createOrUpdateContainerService(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.containerServiceName,
            parsed.body
          )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ContainerServiceClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ContainerServiceClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ContainerServiceClient());
