import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkInterface,
  type NetworkInterfaceListResult,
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

/** Semantic MCP server exposing every operation of the Azure Network Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkinterface-2015-06-15-swagger";
const SERVER_VERSION = "2015-06-15";

const subscriptionSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupSchema = z.string().min(1).describe("The name of the resource group");

const networkInterfaceSchema = z.string().min(1).describe("The name of the network interface");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version (defaults to 2015-06-15)");

const resourcePropertiesSchema = z
  .object({
    dnsSettings: z
      .object({
        appliedDnsServers: z.array(z.string()).optional(),
        dnsServers: z.array(z.string()).optional(),
        internalDnsNameLabel: z.string().optional(),
        internalFqdn: z.string().optional(),
      })
      .strict()
      .optional(),
    enableIPForwarding: z.boolean().optional(),
    ipConfigurations: z
      .array(
        z
          .object({
            id: z.string().optional(),
            name: z.string().optional(),
            etag: z.string().optional(),
            properties: z
              .object({
                privateIPAddress: z.string().optional(),
                privateIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
                provisioningState: z.string().optional(),
                primary: z.boolean().optional(),
                subnet: z.object({ id: z.string().optional() }).strict().optional(),
                publicIPAddress: z.object({ id: z.string().optional() }).strict().optional(),
                loadBalancerBackendAddressPools: z
                  .array(z.object({ id: z.string().optional() }).strict())
                  .optional(),
                loadBalancerInboundNatRules: z
                  .array(z.object({ id: z.string().optional() }).strict())
                  .optional(),
              })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    macAddress: z.string().optional(),
    networkSecurityGroup: z.object({ id: z.string().optional() }).strict().optional(),
    primary: z.boolean().optional(),
    provisioningState: z.string().optional(),
    resourceGuid: z.string().optional(),
    virtualMachine: z.object({ id: z.string().optional() }).strict().optional(),
  })
  .strict();

const networkInterfaceBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: resourcePropertiesSchema.optional(),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId: subscriptionSchema, apiVersion: apiVersionSchema }).strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    networkInterfaceName: networkInterfaceSchema,
    apiVersion: apiVersionSchema,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    networkInterfaceName: networkInterfaceSchema,
    body: networkInterfaceBodySchema.describe(
      "Parameters supplied to the create or update network interface operation"
    ),
    apiVersion: apiVersionSchema,
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionSchema,
    resourceGroupName: resourceGroupSchema,
    networkInterfaceName: networkInterfaceSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "accepted" }] };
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
      name: "network_interfaces_list_all",
      description:
        "Gets all network interfaces in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.listAll(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_interfaces_list",
      description:
        "Gets all network interfaces in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      operationId: "NetworkInterfaces_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NetworkInterfaceListResult> =>
          client.list(parsed.subscriptionId, parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_interfaces_get",
      description:
        "Gets information about the specified network interface from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.get(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkInterfaceName, {
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "network_interfaces_create_or_update",
      description:
        "Creates or updates a network interface via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<NetworkInterface> =>
          client.createOrUpdate(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkInterfaceName,
            parsed.body,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_interfaces_delete",
      description:
        "Deletes the specified network interface via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      operationId: "NetworkInterfaces_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.delete(parsed.subscriptionId, parsed.resourceGroupName, parsed.networkInterfaceName, {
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
