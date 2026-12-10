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

/** Semantic MCP server exposing every operation of the Azure Container Service API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-containerservice-2016-03-30-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices";
const SERVICE_BASE = `${RESOURCE_GROUP_BASE}/{containerServiceName}`;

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
  .describe("Client API version override (defaults to 2016-03-30)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const containerServiceNameSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
  .describe("The name of the container service in the specified subscription and resource group");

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
  .describe("Size of the virtual machines");

const agentPoolProfileSchema = z
  .object({
    name: z.string().min(1).describe("Unique name of the agent pool profile"),
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the FQDN for the agent pool"),
    vmSize: vmSizeSchema,
    count: z
      .number()
      .int()
      .min(1)
      .max(100)
      .optional()
      .describe("Number of agents (VMs) to host docker containers"),
    fqdn: z.string().optional().describe("FQDN for the agent pool (read-only)"),
  })
  .strict();

const sshPublicKeySchema = z
  .object({
    keyData: z.string().min(1).describe("Certificate public key in PEM format"),
  })
  .strict();

const linuxProfileSchema = z
  .object({
    adminUsername: z.string().min(1).describe("The administrator username to use for all Linux VMs"),
    ssh: z
      .object({
        publicKeys: z.array(sshPublicKeySchema).min(1).describe("The list of SSH public keys"),
      })
      .strict(),
  })
  .strict();

const masterProfileSchema = z
  .object({
    dnsPrefix: z.string().min(1).describe("DNS prefix used to create the FQDN for the master"),
    count: z.number().int().optional().describe("Number of masters (VMs): 1, 3 or 5"),
    fqdn: z.string().optional().describe("FQDN for the master (read-only)"),
  })
  .strict();

const orchestratorProfileSchema = z
  .object({
    orchestratorType: z.enum(["Swarm", "DCOS"]).describe("The orchestrator managing cluster resources"),
  })
  .strict();

const diagnosticsProfileSchema = z
  .object({
    vmDiagnostics: z
      .object({
        enabled: z.boolean().describe("Whether the VM diagnostic agent is provisioned"),
        storageUri: z.string().optional().describe("Storage account URI for diagnostics (read-only)"),
      })
      .strict(),
  })
  .strict();

const windowsProfileSchema = z
  .object({
    adminUsername: z.string().min(1).describe("The administrator username for Windows VMs"),
    adminPassword: z.string().min(1).describe("The administrator password for Windows VMs"),
  })
  .strict();

const containerServiceSchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        masterProfile: masterProfileSchema,
        agentPoolProfiles: z.array(agentPoolProfileSchema).min(1).describe("Properties of the agent pool"),
        linuxProfile: linuxProfileSchema,
        orchestratorProfile: orchestratorProfileSchema.optional(),
        diagnosticsProfile: diagnosticsProfileSchema.optional(),
        windowsProfile: windowsProfileSchema.optional(),
      })
      .strict()
      .describe("Properties of the container service"),
  })
  .strict();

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

const serviceSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    containerServiceName: containerServiceNameSchema,
    parameters: containerServiceSchema,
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
      name: "container_services_delete",
      description: "Deletes the specified container service (long running operation).",
      method: "DELETE",
      path: SERVICE_BASE,
      operationId: "ContainerServices_Delete",
      inputSchema: serviceSchemaInput,
      handler: (input) =>
        run(serviceSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteService(
            {
              resourceGroupName: parsed.resourceGroupName,
              containerServiceName: parsed.containerServiceName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "container_services_get",
      description: "Gets the properties of the specified container service.",
      method: "GET",
      path: SERVICE_BASE,
      operationId: "ContainerServices_Get",
      inputSchema: serviceSchemaInput,
      handler: (input) =>
        run(serviceSchemaInput, input, async (parsed): Promise<ContainerService> =>
          client.get(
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
      description: "Creates or updates a container service with the specified configuration (long running operation).",
      method: "PUT",
      path: SERVICE_BASE,
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: createServiceSchema,
      handler: (input) =>
        run(createServiceSchema, input, async (parsed): Promise<ContainerService> => {
          const body: ContainerService = {
            location: parsed.parameters.location,
            tags: parsed.parameters.tags,
            properties: parsed.parameters.properties,
          };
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
