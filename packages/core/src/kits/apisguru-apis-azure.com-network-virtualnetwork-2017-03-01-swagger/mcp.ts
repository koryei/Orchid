/**
 * Semantic MCP server exposing every operation of the Azure Network API as a
 * tool with a strict Zod input schema and a handler wired to the SDK.
 */
import { z } from "zod";
import { ApiError, OrchidClient, assertSafeJsonDepth, redactSecrets } from "./sdk";
import type { McpToolResult, Subnet, VirtualNetwork, VirtualNetworkPeering } from "./types";

export type { McpTextContent, McpToolResult } from "./types";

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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Default server identity. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2017-03-01-swagger";
/** Default server version. */
export const SERVER_VERSION = "0.0.1";

/** Upper bounds keep every schema linear-time and every payload bounded. */
const MAX_IDENTIFIER = 256;
const MAX_QUERY = 256;
const MAX_PREFIX = 1024;
const MAX_COLLECTION = 256;

const identifier = z.string().min(1).max(MAX_IDENTIFIER);
const subscriptionId = identifier.optional().describe("Azure subscription id (defaults to the client value)");
const resourceGroupName = identifier.optional().describe("Resource group name (defaults to the client value)");
const virtualNetworkName = identifier.describe("Name of the virtual network");
const subnetName = identifier.describe("Name of the subnet");
const virtualNetworkPeeringName = identifier.describe("Name of the virtual network peering");
const expand = z.string().max(MAX_QUERY).optional().describe("OData $expand expression");
const jsonObject = z.record(z.unknown()).describe("Arbitrary JSON resource payload");
const stringList = z.array(z.string().max(MAX_PREFIX)).max(MAX_PREFIX).optional();

const subnetBody = z
  .object({
    id: z.string().max(MAX_PREFIX).optional(),
    name: z.string().max(MAX_IDENTIFIER).optional(),
    type: z.string().max(MAX_IDENTIFIER).optional(),
    etag: z.string().max(MAX_QUERY).optional(),
    properties: z
      .object({
        addressPrefix: z.string().max(MAX_QUERY).optional(),
        provisioningState: z.string().max(MAX_QUERY).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Subnet resource to create or update");

const peeringBody = z
  .object({
    id: z.string().max(MAX_PREFIX).optional(),
    name: z.string().max(MAX_IDENTIFIER).optional(),
    type: z.string().max(MAX_IDENTIFIER).optional(),
    etag: z.string().max(MAX_QUERY).optional(),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        peeringState: z.string().max(MAX_QUERY).optional(),
        provisioningState: z.string().max(MAX_QUERY).optional(),
        useRemoteGateways: z.boolean().optional(),
        remoteVirtualNetwork: z.object({ id: z.string().max(MAX_PREFIX).optional() }).passthrough().optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Virtual network peering resource to create or update");

const virtualNetworkBody = z
  .object({
    id: z.string().max(MAX_PREFIX).optional(),
    name: z.string().max(MAX_IDENTIFIER).optional(),
    type: z.string().max(MAX_IDENTIFIER).optional(),
    location: z.string().max(MAX_IDENTIFIER).optional(),
    tags: z.record(z.string().max(MAX_QUERY)).optional(),
    etag: z.string().max(MAX_QUERY).optional(),
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: stringList }).passthrough().optional(),
        dhcpOptions: z.object({ dnsServers: stringList }).passthrough().optional(),
        provisioningState: z.string().max(MAX_QUERY).optional(),
        resourceGuid: z.string().max(MAX_QUERY).optional(),
        subnets: z.array(jsonObject).max(MAX_COLLECTION).optional(),
        virtualNetworkPeerings: z.array(jsonObject).max(MAX_COLLECTION).optional(),
      })
      .passthrough()
      .optional(),
  })
  .passthrough()
  .describe("Virtual network resource to create or update");

/** Every tool: name, description, verb, path, operation id, schema and SDK call. */
interface ToolRow {
  readonly operationId: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly schema: z.ZodObject<Record<string, z.ZodTypeAny>>;
  readonly call: (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>;
}

const VNET_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks/{virtualNetworkName}";
const SUBNET_PATH = `${VNET_PATH}/subnets/{subnetName}`;
const PEERING_PATH = `${VNET_PATH}/virtualNetworkPeerings/{virtualNetworkPeeringName}`;

const listAllSchema = z.object({ subscriptionId }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const getVnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName, expand }).strict();
const createVnetSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, body: virtualNetworkBody })
  .strict();
const deleteVnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
const checkIpSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    virtualNetworkName,
    ipAddress: z.string().min(1).max(64).optional().describe("Private IP address to verify"),
  })
  .strict();
const listSubnetsSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
const getSubnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, expand }).strict();
const createSubnetSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName, body: subnetBody })
  .strict();
const deleteSubnetSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName, subnetName }).strict();
const usageSchema = z.object({ subscriptionId, resourceGroupName, virtualNetworkName }).strict();
const listPeeringsSchema = usageSchema;
const getPeeringSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName })
  .strict();
const createPeeringSchema = z
  .object({ subscriptionId, resourceGroupName, virtualNetworkName, virtualNetworkPeeringName, body: peeringBody })
  .strict();
const deletePeeringSchema = getPeeringSchema;

const TOOL_ROWS: readonly ToolRow[] = [
  {
    operationId: "VirtualNetworks_ListAll",
    description: "List every virtual network in a subscription",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
    schema: listAllSchema,
    call: (client, parsed) => client.listAllVirtualNetworks({ subscriptionId: parsed.subscriptionId as string }),
  },
  {
    operationId: "VirtualNetworks_List",
    description: "List every virtual network inside a resource group",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks",
    schema: listSchema,
    call: (client, parsed) => client.listVirtualNetworks(parsed),
  },
  {
    operationId: "VirtualNetworks_Delete",
    description: "Delete the specified virtual network",
    method: "DELETE",
    path: VNET_PATH,
    schema: deleteVnetSchema,
    call: (client, parsed) => client.deleteVirtualNetwork(parsed as { virtualNetworkName: string }),
  },
  {
    operationId: "VirtualNetworks_Get",
    description: "Get one virtual network by resource group and name",
    method: "GET",
    path: VNET_PATH,
    schema: getVnetSchema,
    call: (client, parsed) => client.getVirtualNetwork(parsed as { virtualNetworkName: string }),
  },
  {
    operationId: "VirtualNetworks_CreateOrUpdate",
    description: "Create or update a virtual network in a resource group",
    method: "PUT",
    path: VNET_PATH,
    schema: createVnetSchema,
    call: (client, parsed) =>
      client.createOrUpdateVirtualNetwork({
        ...parsed,
        body: parsed.body as VirtualNetwork,
      } as { virtualNetworkName: string; body: VirtualNetwork }),
  },
  {
    operationId: "VirtualNetworks_CheckIPAddressAvailability",
    description: "Check whether a private IP address is available in a virtual network",
    method: "GET",
    path: `${VNET_PATH}/CheckIPAddressAvailability`,
    schema: checkIpSchema,
    call: (client, parsed) =>
      client.checkIpAddressAvailability(parsed as { virtualNetworkName: string; ipAddress?: string }),
  },
  {
    operationId: "Subnets_List",
    description: "List all subnets of a virtual network",
    method: "GET",
    path: `${VNET_PATH}/subnets`,
    schema: listSubnetsSchema,
    call: (client, parsed) => client.listSubnets(parsed as { virtualNetworkName: string }),
  },
  {
    operationId: "Subnets_Delete",
    description: "Delete a subnet from a virtual network",
    method: "DELETE",
    path: SUBNET_PATH,
    schema: deleteSubnetSchema,
    call: (client, parsed) => client.deleteSubnet(parsed as { virtualNetworkName: string; subnetName: string }),
  },
  {
    operationId: "Subnets_Get",
    description: "Get one subnet by virtual network and resource group",
    method: "GET",
    path: SUBNET_PATH,
    schema: getSubnetSchema,
    call: (client, parsed) =>
      client.getSubnet(parsed as { virtualNetworkName: string; subnetName: string; expand?: string }),
  },
  {
    operationId: "Subnets_CreateOrUpdate",
    description: "Create or update a subnet in a virtual network",
    method: "PUT",
    path: SUBNET_PATH,
    schema: createSubnetSchema,
    call: (client, parsed) =>
      client.createOrUpdateSubnet({
        ...parsed,
        body: parsed.body as Subnet,
      } as { virtualNetworkName: string; subnetName: string; body: Subnet }),
  },
  {
    operationId: "VirtualNetworks_ListUsage",
    description: "List usage statistics for a virtual network",
    method: "GET",
    path: `${VNET_PATH}/usages`,
    schema: usageSchema,
    call: (client, parsed) => client.listUsage(parsed as { virtualNetworkName: string }),
  },
  {
    operationId: "VirtualNetworkPeerings_List",
    description: "List all peerings of a virtual network",
    method: "GET",
    path: `${VNET_PATH}/virtualNetworkPeerings`,
    schema: listPeeringsSchema,
    call: (client, parsed) => client.listPeerings(parsed as { virtualNetworkName: string }),
  },
  {
    operationId: "VirtualNetworkPeerings_Delete",
    description: "Delete a virtual network peering",
    method: "DELETE",
    path: PEERING_PATH,
    schema: deletePeeringSchema,
    call: (client, parsed) =>
      client.deletePeering(parsed as { virtualNetworkName: string; virtualNetworkPeeringName: string }),
  },
  {
    operationId: "VirtualNetworkPeerings_Get",
    description: "Get one virtual network peering",
    method: "GET",
    path: PEERING_PATH,
    schema: getPeeringSchema,
    call: (client, parsed) =>
      client.getPeering(parsed as { virtualNetworkName: string; virtualNetworkPeeringName: string }),
  },
  {
    operationId: "VirtualNetworkPeerings_CreateOrUpdate",
    description: "Create or update a peering in a virtual network",
    method: "PUT",
    path: PEERING_PATH,
    schema: createPeeringSchema,
    call: (client, parsed) =>
      client.createOrUpdatePeering({
        ...parsed,
        body: parsed.body as VirtualNetworkPeering,
      } as { virtualNetworkName: string; virtualNetworkPeeringName: string; body: VirtualNetworkPeering }),
  },
];

/** `VirtualNetworks_ListAll` becomes `virtual_networks_list_all`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    assertSafeJsonDepth(input);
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
  return TOOL_ROWS.map((row) => ({
    name: toolName(row.operationId),
    description: `${row.description} (${row.operationId}).`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema: row.schema,
    handler: (input: unknown) =>
      run(row.schema, input, async (parsed) => row.call(client, parsed as Record<string, unknown>)),
  }));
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
