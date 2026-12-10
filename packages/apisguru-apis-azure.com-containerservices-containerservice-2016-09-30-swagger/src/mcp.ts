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

const SERVER_NAME = "apisguru-apis-azure.com-containerservices-containerservice-2016-09-30-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; overrides the client default");

const resourceGroupSchema = z
  .string()
  .min(1)
  .describe("Name of the Azure resource group");

const containerServiceNameSchema = z
  .string()
  .min(1)
  .describe("Name of the Azure container service");

const listSchema = z.object({ subscriptionId: subscriptionSchema }).strict();

const listByResourceGroupSchema = z
  .object({ resourceGroupName: resourceGroupSchema, subscriptionId: subscriptionSchema })
  .strict();

const namedSchema = z
  .object({
    resourceGroupName: resourceGroupSchema,
    containerServiceName: containerServiceNameSchema,
    subscriptionId: subscriptionSchema,
  })
  .strict();

const containerServicePayloadSchema = z
  .object({
    location: z.string().min(1).describe("Azure region of the container service"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        masterProfile: z
          .object({
            count: z.union([z.literal(1), z.literal(3), z.literal(5)]).optional(),
            dnsPrefix: z.string().min(1),
          })
          .strict(),
        agentPoolProfiles: z
          .array(
            z
              .object({
                count: z.number().int().min(1).max(100),
                dnsPrefix: z.string().min(1),
                name: z.string().min(1),
                vmSize: z.string().min(1),
              })
              .strict()
          )
          .min(1),
        linuxProfile: z
          .object({
            adminUsername: z.string().min(1),
            ssh: z
              .object({
                publicKeys: z
                  .array(z.object({ keyData: z.string().min(1) }).strict())
                  .min(1),
              })
              .strict(),
          })
          .strict(),
        orchestratorProfile: z
          .object({
            orchestratorType: z.enum(["Swarm", "DCOS", "Custom", "Kubernetes"]),
          })
          .strict()
          .optional(),
        customProfile: z.object({ orchestrator: z.string().min(1) }).strict().optional(),
        diagnosticsProfile: z
          .object({
            vmDiagnostics: z.object({ enabled: z.boolean() }).strict(),
          })
          .strict()
          .optional(),
        servicePrincipalProfile: z
          .object({ clientId: z.string().min(1), secret: z.string().min(1) })
          .strict()
          .optional(),
        windowsProfile: z
          .object({ adminUsername: z.string().min(1), adminPassword: z.string().min(1) })
          .strict()
          .optional(),
      })
      .strict()
      .describe("Container service properties"),
  })
  .strict();

const createOrUpdateSchema = namedSchema
  .extend({ body: containerServicePayloadSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const details = error instanceof z.ZodError ? error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") : message;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${details}` : details }],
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
        "List every container service in the subscription, including state, orchestrator, master/agent counts and FQDNs.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/containerServices",
      operationId: "ContainerServices_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listContainerServices({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "container_services_list_by_resource_group",
      description:
        "List every container service in a subscription and resource group with their full properties.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices",
      operationId: "ContainerServices_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<ContainerServiceListResult> =>
          client.listContainerServicesByResourceGroup(parsed.resourceGroupName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "container_services_get",
      description: "Get the properties of a single container service by resource group and name.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_Get",
      inputSchema: namedSchema,
      handler: (input) =>
        run(namedSchema, input, async (parsed): Promise<ContainerService> =>
          client.getContainerService(parsed.resourceGroupName, parsed.containerServiceName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "container_services_create_or_update",
      description:
        "Create or update a container service with the given orchestrator, master and agent configuration.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<ContainerService> =>
          client.createOrUpdateContainerService(
            parsed.resourceGroupName,
            parsed.containerServiceName,
            parsed.body as ContainerService,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "container_services_delete",
      description: "Delete a container service; returns an empty confirmation on success.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/containerServices/{containerServiceName}",
      operationId: "ContainerServices_Delete",
      inputSchema: namedSchema,
      handler: (input) =>
        run(namedSchema, input, async (parsed): Promise<{ deleted: string }> => {
          await client.deleteContainerService(parsed.resourceGroupName, parsed.containerServiceName, {
            subscriptionId: parsed.subscriptionId,
          });
          return { deleted: parsed.containerServiceName };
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

export type { ClientOptions };
