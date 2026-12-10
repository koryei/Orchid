import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type BastionHost,
  type BastionHostListResult,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Bastion Hosts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-bastionhost-2019-08-01-swagger";
const SERVER_VERSION = "2019-08-01";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const bastionHostNameSchema = z.string().min(1).describe("The name of the Bastion Host.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to 2019-08-01.");

const ipConfigurationSchema = z
  .object({
    id: z.string().optional().describe("Resource ID of the IP configuration."),
    name: z.string().optional().describe("Name of the IP configuration."),
    properties: z
      .object({
        privateIPAllocationMethod: z
          .enum(["Static", "Dynamic"])
          .optional()
          .describe("IP address allocation method."),
        publicIPAddress: z.object({ id: z.string().optional() }).describe("Reference to the public IP address."),
        subnet: z.object({ id: z.string().optional() }).describe("Reference to the subnet."),
      })
      .strict()
      .optional()
      .describe("Properties of the IP configuration."),
  })
  .strict();

const bastionHostSchema = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: z
      .object({
        dnsName: z.string().optional().describe("FQDN for the endpoint on which the bastion host is accessible."),
        ipConfigurations: z.array(ipConfigurationSchema).optional().describe("IP configurations of the Bastion Host."),
      })
      .strict()
      .optional()
      .describe("Properties of the Bastion Host."),
  })
  .strict();

const listSubscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const listResourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const bastionHostParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    bastionHostName: bastionHostNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    bastionHostName: bastionHostNameSchema,
    apiVersion: apiVersionSchema,
    bastionHost: bastionHostSchema.describe("Parameters supplied to the create or update Bastion Host operation."),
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

function endpoint(index: number): { method: string; path: string; operationId: string } {
  const spec = SDK_ENDPOINTS[index];
  if (!spec) {
    throw new Error(`Missing SDK endpoint at index ${index}`);
  }
  return { method: spec.method, path: spec.path, operationId: spec.operationId };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "bastion_hosts_list",
      description:
        "Lists all Bastion Hosts in a subscription. Calls GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/bastionHosts.",
      ...endpoint(0),
      inputSchema: listSubscriptionSchema,
      handler: (input) =>
        run(listSubscriptionSchema, input, async (parsed): Promise<BastionHostListResult> =>
          client.listBastionHosts({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "bastion_hosts_list_by_resource_group",
      description:
        "Lists all Bastion Hosts in a resource group. Calls GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts.",
      ...endpoint(1),
      inputSchema: listResourceGroupSchema,
      handler: (input) =>
        run(listResourceGroupSchema, input, async (parsed): Promise<BastionHostListResult> =>
          client.listBastionHostsByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bastion_hosts_delete",
      description:
        "Deletes the specified Bastion Host. Calls DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}.",
      ...endpoint(2),
      inputSchema: bastionHostParamsSchema,
      handler: (input) =>
        run(bastionHostParamsSchema, input, async (parsed): Promise<string> => {
          await client.deleteBastionHost({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            bastionHostName: parsed.bastionHostName,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
        }),
    },
    {
      name: "bastion_hosts_get",
      description:
        "Gets the specified Bastion Host. Calls GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}.",
      ...endpoint(3),
      inputSchema: bastionHostParamsSchema,
      handler: (input) =>
        run(bastionHostParamsSchema, input, async (parsed): Promise<BastionHost> =>
          client.getBastionHost({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            bastionHostName: parsed.bastionHostName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "bastion_hosts_create_or_update",
      description:
        "Creates or updates the specified Bastion Host. Calls PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/bastionHosts/{bastionHostName}.",
      ...endpoint(4),
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<BastionHost> =>
          client.createOrUpdateBastionHost({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            bastionHostName: parsed.bastionHostName,
            apiVersion: parsed.apiVersion,
            bastionHost: parsed.bastionHost,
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
