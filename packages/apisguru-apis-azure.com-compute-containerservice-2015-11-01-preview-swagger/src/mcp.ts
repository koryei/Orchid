import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ContainerService } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-compute-containerservice-2015-11-01-preview-swagger";
const SERVER_VERSION = "2015-11-01-preview";

const RESOURCE_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2015-11-01-preview.");
const containerServiceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the container service within the given subscription and resource group.");

const scopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const containerServiceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const agentPoolProfileSchema = z
  .object({
    count: z.number().int().min(1).max(100).optional().describe("No. of agents (VMs) hosting docker containers."),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the agent pool FQDN."),
    fqdn: z.string().optional().describe("Read-only FQDN for the agent pool."),
    name: z.string().min(1).describe("Unique name of the agent pool profile."),
    vmSize: z.string().optional().describe("Size of agent VMs."),
  })
  .strict();

const sshPublicKeySchema = z
  .object({
    keyData: z.string().min(1).describe("SSH certificate public key in Pem format."),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().min(1).describe("The administrator username to use for all Linux VMs."),
    ssh: z
      .object({
        publicKeys: z.array(sshPublicKeySchema).optional().describe("SSH public keys for Linux based VMs."),
      })
      .strict(),
  })
  .strict();

const masterProfileSchema = z
  .object({
    count: z.number().int().optional().describe("Number of masters (VMs) in the container cluster."),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the master FQDN."),
    fqdn: z.string().optional().describe("Read-only FQDN for the master."),
  })
  .strict();

const orchestratorProfileSchema = z
  .object({
    orchestratorType: z.string().optional().describe("Orchestrator managing the container cluster resources."),
  })
  .strict();

const diagnosticsProfileSchema = z
  .object({
    vmDiagnostics: z
      .object({
        enabled: z.boolean().optional().describe("Whether the VM Diagnostic Agent is provisioned."),
        storageUri: z.string().optional().describe("Read-only storage URI for VM diagnostics."),
      })
      .strict()
      .optional(),
  })
  .strict();

const windowsProfileSchema = z
  .object({
    adminPassword: z.string().min(1).describe("The administrator password for the Windows jumpbox."),
    adminUsername: z.string().min(1).describe("The administrator username for the Windows jumpbox."),
  })
  .strict();

const containerServicePropertiesSchema = z
  .object({
    agentPoolProfiles: z.array(agentPoolProfileSchema).describe("Properties of agent pools."),
    diagnosticsProfile: diagnosticsProfileSchema.optional(),
    linuxProfile: linuxProfileSchema,
    masterProfile: masterProfileSchema,
    orchestratorProfile: orchestratorProfileSchema.optional(),
    provisioningState: z.string().optional().describe("Read-only provisioning state."),
    windowsProfile: windowsProfileSchema.optional(),
  })
  .strict();

const containerServiceBodySchema = z
  .object({
    id: z.string().optional().describe("Read-only resource id."),
    location: z.string().min(1).describe("Resource location."),
    name: z.string().optional().describe("Read-only resource name."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Read-only resource type."),
    properties: containerServicePropertiesSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    apiVersion: apiVersionSchema,
    body: containerServiceBodySchema.describe(
      "Parameters supplied to the Create Container Service operation."
    ),
  })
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
      name: "container_service_list_by_resource_group",
      description:
        "The operation to list container services in a resource group (GET on the containerServices collection).",
      method: "GET",
      path: RESOURCE_BASE,
      operationId: "ContainerService_ListByResourceGroup",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, (parsed) =>
          client.containerServiceListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_service_delete",
      description: "The operation to delete a container service. Long running operation.",
      method: "DELETE",
      path: `${RESOURCE_BASE}/{containerServiceName}`,
      operationId: "ContainerService_Delete",
      inputSchema: containerServiceScopeSchema,
      handler: (input) =>
        run(containerServiceScopeSchema, input, async (parsed) => {
          await client.containerServiceDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerServiceName: parsed.containerServiceName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, containerServiceName: parsed.containerServiceName };
        }),
    },
    {
      name: "container_service_get",
      description: "The operation to get a container service.",
      method: "GET",
      path: `${RESOURCE_BASE}/{containerServiceName}`,
      operationId: "ContainerService_Get",
      inputSchema: containerServiceScopeSchema,
      handler: (input) =>
        run(containerServiceScopeSchema, input, (parsed) =>
          client.containerServiceGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerServiceName: parsed.containerServiceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "container_service_create_or_update",
      description: "The operation to create or update a container service. Long running operation.",
      method: "PUT",
      path: `${RESOURCE_BASE}/{containerServiceName}`,
      operationId: "ContainerService_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, (parsed) =>
          client.containerServiceCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              containerServiceName: parsed.containerServiceName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ContainerService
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
