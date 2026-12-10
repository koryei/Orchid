import { z } from "zod";
import {
  ApiError,
  ContainerServiceClient,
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

const SERVER_NAME = "apisguru-apis-azure.com-containerservice-containerservice-2016-09-30-swagger";
const SERVER_VERSION = "2016-09-30";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription id that scopes the request");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override, defaults to 2016-09-30");
const accessToken = z
  .string()
  .min(1)
  .optional()
  .describe("Per-call bearer token overriding the client credentials");
const resourceGroupName = z.string().min(1).describe("Name of the Azure resource group");
const containerServiceName = z.string().min(1).describe("Name of the container service");

const subscriptionSchema = z.object({ subscriptionId, apiVersion, accessToken }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId, resourceGroupName, apiVersion, accessToken })
  .strict();

const itemSchema = z
  .object({ subscriptionId, resourceGroupName, containerServiceName, apiVersion, accessToken })
  .strict();

const sshPublicKeySchema = z
  .object({ keyData: z.string().min(1).describe("SSH public key in PEM format") })
  .strict();

const agentPoolSchema = z
  .object({
    name: z.string().min(1),
    dnsPrefix: z.string().min(1),
    count: z.number().int().min(1).max(100),
    vmSize: z.string().min(1),
    fqdn: z.string().optional(),
  })
  .strict();

const containerServiceBodySchema: z.ZodType<ContainerService> = z
  .object({
    location: z.string().min(1).describe("Azure region, e.g. westus"),
    tags: z.record(z.string()).optional(),
    properties: z.object({
      orchestratorProfile: z.object({ orchestratorType: z.string().min(1) }).optional(),
      masterProfile: z.object({
        dnsPrefix: z.string().min(1),
        count: z.union([z.literal(1), z.literal(3), z.literal(5)]).optional(),
      }),
      agentPoolProfiles: z.array(agentPoolSchema).min(1),
      linuxProfile: z.object({
        adminUsername: z.string().min(1),
        ssh: z.object({ publicKeys: z.array(sshPublicKeySchema).min(1) }),
      }),
      windowsProfile: z
        .object({ adminUsername: z.string().min(1), adminPassword: z.string().min(1) })
        .optional(),
      servicePrincipalProfile: z
        .object({ clientId: z.string().min(1), secret: z.string().min(1) })
        .optional(),
      diagnosticsProfile: z
        .object({ vmDiagnostics: z.object({ enabled: z.boolean() }) })
        .optional(),
    }),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    containerServiceName,
    containerService: containerServiceBodySchema,
    apiVersion,
    accessToken,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues
      .map((issue) => `${issue.path.join(".") || "<root>"}: ${issue.message}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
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
      name: "list_container_services",
      description:
        "List every container service in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      operationId: "ContainerServices_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listContainerServices({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            accessToken: parsed.accessToken,
          })
        ),
    },
    {
      name: "list_container_services_by_resource_group",
      description:
        "List container services inside one resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listContainerServicesByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
            accessToken: parsed.accessToken,
          })
        ),
    },
    {
      name: "get_container_service",
      description:
        "Get one container service with its state, orchestrator, master/agent counts and FQDNs (GET .../containerServices/{containerServiceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<ContainerService> =>
          client.getContainerService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerServiceName: parsed.containerServiceName,
            apiVersion: parsed.apiVersion,
            accessToken: parsed.accessToken,
          })
        ),
    },
    {
      name: "create_or_update_container_service",
      description:
        "Create or update a container service with the given orchestrator, master and agent configuration (PUT .../containerServices/{containerServiceName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerService> =>
          client.createOrUpdateContainerService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              containerServiceName: parsed.containerServiceName,
              apiVersion: parsed.apiVersion,
              accessToken: parsed.accessToken,
            },
            parsed.containerService
          )
        ),
    },
    {
      name: "delete_container_service",
      description:
        "Delete one container service; other resources of the resource group are left untouched (DELETE .../containerServices/{containerServiceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<Record<string, never>> => {
          await client.deleteContainerService({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            containerServiceName: parsed.containerServiceName,
            apiVersion: parsed.apiVersion,
            accessToken: parsed.accessToken,
          });
          return {};
        }),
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

export type { ClientOptions };
