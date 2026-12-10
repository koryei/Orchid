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

/** Semantic MCP server exposing every operation of the Container Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-containerservice-2017-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONTAINER_SERVICES_BY_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const CONTAINER_SERVICE_BASE = `${CONTAINER_SERVICES_BY_GROUP}/{containerServiceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group.");

const containerServiceNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9][-a-zA-Z0-9_]*$/)
  .describe("The name of the container service in the specified subscription and resource group.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-07-01).");

const sshPublicKeySchema = z
  .object({
    keyData: z.string().min(1).describe("Certificate public key in PEM format, with or without headers."),
  })
  .strict();

const sshConfigurationSchema = z
  .object({
    publicKeys: z
      .array(sshPublicKeySchema)
      .min(1)
      .describe("The list of SSH public keys used to authenticate with Linux-based VMs."),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z
      .string()
      .min(1)
      .regex(/^[A-Za-z][-A-Za-z0-9_]*$/)
      .describe("The administrator username to use for Linux VMs."),
    ssh: sshConfigurationSchema,
  })
  .strict();

const windowsProfileSchema = z
  .object({
    adminUsername: z
      .string()
      .min(1)
      .regex(/^[a-zA-Z0-9]+([._]?[a-zA-Z0-9]+)*$/)
      .describe("The administrator username to use for Windows VMs."),
    adminPassword: z.string().min(12).max(123).describe("The administrator password to use for Windows VMs."),
  })
  .strict();

const keyVaultSecretRefSchema = z
  .object({
    vaultID: z.string().min(1).describe("Key vault identifier."),
    secretName: z.string().min(1).describe("The secret name."),
    version: z.string().optional().describe("The secret version."),
  })
  .strict();

const servicePrincipalProfileSchema = z
  .object({
    clientId: z.string().min(1).describe("The ID for the service principal."),
    secret: z.string().optional().describe("The secret password associated with the service principal."),
    keyVaultSecretRef: keyVaultSecretRefSchema.optional(),
  })
  .strict();

const orchestratorProfileSchema = z
  .object({
    orchestratorType: z
      .enum(["Kubernetes", "Swarm", "DCOS", "DockerCE", "Custom"])
      .describe("The orchestrator to use to manage container service cluster resources."),
    orchestratorVersion: z
      .string()
      .optional()
      .describe("The version of the orchestrator, for example 1.6.11."),
  })
  .strict();

const osDiskSchema = z
  .number()
  .int()
  .min(0)
  .max(1023)
  .describe("OS disk size in GB for every machine in this master/agent pool.");

const masterProfileSchema = z
  .object({
    count: z
      .union([z.literal(1), z.literal(3), z.literal(5)])
      .optional()
      .describe("Number of masters (VMs) in the container service cluster."),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the FQDN for the master pool."),
    firstConsecutiveStaticIP: z
      .string()
      .optional()
      .describe("First static IP of the masters, defaults to 10.240.255.5."),
    osDiskSizeGB: osDiskSchema.optional(),
    storageProfile: z.enum(["StorageAccount", "ManagedDisks"]).optional(),
    vnetSubnetID: z.string().optional().describe("VNet SubnetID specifies the VNet's subnet identifier."),
    vmSize: z.string().min(1).describe("Size of master VMs, for example Standard_D2_v2."),
  })
  .strict();

const agentPoolProfileSchema = z
  .object({
    count: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Number of agents (VMs) hosting docker containers, 1 to 100."),
    dnsPrefix: z.string().optional().describe("DNS prefix used to create the FQDN for the agent pool."),
    name: z.string().min(1).describe("Unique name of the agent pool profile."),
    osDiskSizeGB: osDiskSchema.optional(),
    osType: z.enum(["Linux", "Windows"]).optional().describe("OS type of the agent pool machines."),
    ports: z
      .array(z.number().int().min(1).max(65535))
      .optional()
      .describe("Ports exposed on this agent pool."),
    storageProfile: z.enum(["StorageAccount", "ManagedDisks"]).optional(),
    vnetSubnetID: z.string().optional().describe("VNet SubnetID specifies the VNet's subnet identifier."),
    vmSize: z.string().min(1).describe("Size of agent VMs, for example Standard_D2_v2."),
  })
  .strict();

const customProfileSchema = z
  .object({
    orchestrator: z.string().min(1).describe("The name of the custom orchestrator to use."),
  })
  .strict();

const vmDiagnosticsSchema = z
  .object({
    enabled: z.boolean().describe("Whether the VM diagnostic agent is provisioned on the VM."),
  })
  .strict();

const diagnosticsProfileSchema = z
  .object({
    vmDiagnostics: vmDiagnosticsSchema,
  })
  .strict();

const propertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolProfileSchema).optional().describe("Properties of the agent pools."),
    customProfile: customProfileSchema.optional(),
    diagnosticsProfile: diagnosticsProfileSchema.optional(),
    linuxProfile: linuxProfileSchema.optional(),
    masterProfile: masterProfileSchema.optional(),
    orchestratorProfile: orchestratorProfileSchema.optional(),
    servicePrincipalProfile: servicePrincipalProfileSchema.optional(),
    windowsProfile: windowsProfileSchema.optional(),
  })
  .strict();

const containerServiceBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: propertiesSchema.optional(),
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerServiceWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    body: containerServiceBodySchema,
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

function serviceParams(parsed: z.infer<typeof containerServiceSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  containerServiceName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    containerServiceName: parsed.containerServiceName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "container_services_list",
      description:
        "Gets a list of container services in the specified subscription, returning state, orchestrator, master and agent counts and FQDNs.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      operationId: "ContainerServices_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.containerServicesList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "container_services_list_by_resource_group",
      description: "Gets a list of container services in the specified subscription and resource group.",
      method: "GET",
      path: CONTAINER_SERVICES_BY_GROUP,
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.containerServicesListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "container_services_delete",
      description:
        "Deletes the specified container service without deleting storage accounts, VMs or availability sets created with it.",
      method: "DELETE",
      path: CONTAINER_SERVICE_BASE,
      operationId: "ContainerServices_Delete",
      inputSchema: containerServiceSchema,
      handler: (input) =>
        run(containerServiceSchema, input, async (parsed): Promise<void> =>
          client.containerServicesDelete(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "container_services_get",
      description:
        "Gets the properties of the specified container service including state, orchestrator, master and agent counts and FQDNs.",
      method: "GET",
      path: CONTAINER_SERVICE_BASE,
      operationId: "ContainerServices_Get",
      inputSchema: containerServiceSchema,
      handler: (input) =>
        run(containerServiceSchema, input, async (parsed): Promise<ContainerService> =>
          client.containerServicesGet(serviceParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "container_services_create_or_update",
      description:
        "Creates or updates a container service with the specified orchestrator, master and agent configuration (long running operation).",
      method: "PUT",
      path: CONTAINER_SERVICE_BASE,
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: containerServiceWithBodySchema,
      handler: (input) =>
        run(containerServiceWithBodySchema, input, async (parsed): Promise<ContainerService> =>
          client.containerServicesCreateOrUpdate(
            serviceParams(parsed),
            parsed.body as ContainerService,
            { apiVersion: parsed.apiVersion }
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
