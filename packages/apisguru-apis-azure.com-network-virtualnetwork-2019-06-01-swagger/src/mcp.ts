import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  expandPath,
  type ClientOptions,
  type CommonQuery,
  type PeeringScope,
  type QueryValue,
  type ResourceGroupScope,
  type Subnet,
  type SubnetScope,
  type SubscriptionScope,
  type TagsObject,
  type VirtualNetwork,
  type VirtualNetworkPeering,
  type VirtualNetworkScope,
} from "./client";
import { MAX_DEPTH, MAX_SEGMENT_LENGTH, guardPayload, redact, sanitizeJson } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Network API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-virtualnetwork-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/**
 * Bounded identifier schema: length-capped with no nested quantifiers, so a
 * hostile multi-megabyte string cannot trigger backtracking (ReDoS).
 */
const identifier = (label: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(MAX_SEGMENT_LENGTH)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
    .describe(label);

const subscriptionId = identifier("The subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupName = identifier("The name of the resource group");
const virtualNetworkName = identifier("The name of the virtual network");
const subnetName = identifier("The name of the subnet");
const virtualNetworkPeeringName = identifier("The name of the virtual network peering");
const apiVersion = identifier("Client API version, defaults to 2019-06-01").optional();
const expand = identifier("Expands referenced resources").optional();
const ipAddress = identifier("The private IP address to be verified");
const subResource = z.object({ id: z.string().max(1024).optional() }).describe("Reference to another subresource");

const PATH_PARAMS: Record<string, z.ZodTypeAny> = {
  subscriptionId,
  resourceGroupName,
  virtualNetworkName,
  subnetName,
  virtualNetworkPeeringName,
};

const tagRecord = z.record(z.string().max(MAX_SEGMENT_LENGTH));

const vnetBody = z
  .object({
    id: z.string().max(1024).optional(),
    location: z.string().max(MAX_SEGMENT_LENGTH).optional(),
    tags: tagRecord.optional(),
    etag: z.string().max(MAX_SEGMENT_LENGTH).optional(),
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: z.array(z.string().max(64)).max(256).optional() }).optional(),
        dhcpOptions: z.object({ dnsServers: z.array(z.string().max(64)).max(16).optional() }).optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        subnets: z.array(z.object({ id: z.string().max(1024).optional(), name: z.string().max(MAX_SEGMENT_LENGTH).optional() })).max(512).optional(),
        virtualNetworkPeerings: z.array(z.object({ id: z.string().max(1024).optional(), name: z.string().max(MAX_SEGMENT_LENGTH).optional() })).max(512).optional(),
        ddosProtectionPlan: subResource.optional(),
      })
      .optional(),
  })
  .describe("Virtual Network resource payload");

const subnetBody = z
  .object({
    id: z.string().max(1024).optional(),
    name: z.string().max(MAX_SEGMENT_LENGTH).optional(),
    etag: z.string().max(MAX_SEGMENT_LENGTH).optional(),
    properties: z
      .object({
        addressPrefix: z.string().max(64).optional(),
        addressPrefixes: z.array(z.string().max(64)).max(256).optional(),
        privateEndpointNetworkPolicies: z.string().max(64).optional(),
        privateLinkServiceNetworkPolicies: z.string().max(64).optional(),
        natGateway: subResource.optional(),
        serviceEndpoints: z
          .array(z.object({ service: z.string().max(128).optional(), locations: z.array(z.string().max(64)).max(16).optional() }))
          .max(64)
          .optional(),
      })
      .optional(),
  })
  .describe("Subnet resource payload");

const peeringBody = z
  .object({
    id: z.string().max(1024).optional(),
    name: z.string().max(MAX_SEGMENT_LENGTH).optional(),
    etag: z.string().max(MAX_SEGMENT_LENGTH).optional(),
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        useRemoteGateways: z.boolean().optional(),
        remoteVirtualNetwork: subResource.optional(),
        remoteAddressSpace: z.object({ addressPrefixes: z.array(z.string().max(64)).max(256).optional() }).optional(),
      })
      .optional(),
  })
  .describe("Virtual network peering payload");

const tagsBody = z.object({ tags: tagRecord.optional() }).describe("Tags object for patch operations");

const prepareBody = z
  .object({
    serviceName: z.string().max(MAX_SEGMENT_LENGTH).optional(),
    networkIntentPolicyConfigurations: z
      .array(
        z.object({
          networkIntentPolicyName: z.string().max(MAX_SEGMENT_LENGTH).optional(),
          sourceNetworkIntentPolicy: z.object({ id: z.string().max(1024).optional() }).optional(),
        })
      )
      .max(64)
      .optional(),
  })
  .describe("Parameters supplied to prepare subnet by applying network intent policies");

const unprepareBody = z
  .object({ serviceName: z.string().max(MAX_SEGMENT_LENGTH).optional() })
  .describe("Parameters supplied to unprepare subnet to remove network intent policies");

/** Optional body schema per endpoint index (aligned with `SDK_ENDPOINTS`). */
const BODIES: Record<number, z.ZodTypeAny> = {
  4: tagsBody,
  5: vnetBody,
  10: subnetBody,
  11: prepareBody,
  14: unprepareBody,
  19: peeringBody,
};

/** Extra non-path, non-body fields per endpoint index. */
const EXTRAS: Record<number, Record<string, z.ZodTypeAny>> = {
  3: { expand },
  6: { ipAddress },
  9: { expand },
};

const DESCRIPTIONS: readonly string[] = [
  "Gets all virtual networks in a subscription.",
  "Gets all virtual networks in a resource group.",
  "Deletes the specified virtual network.",
  "Gets the specified virtual network by resource group.",
  "Updates virtual network tags.",
  "Creates or updates a virtual network in the specified resource group.",
  "Checks whether a private IP address is available for use in a virtual network.",
  "Gets all subnets in a virtual network.",
  "Deletes the specified subnet.",
  "Gets the specified subnet by virtual network and resource group.",
  "Creates or updates a subnet in the specified virtual network.",
  "Prepares a subnet by applying network intent policies.",
  "Gets a list of resource navigation links for a subnet.",
  "Gets a list of service association links for a subnet.",
  "Unprepares a subnet by removing network intent policies.",
  "Lists usage stats for a virtual network.",
  "Gets all virtual network peerings in a virtual network.",
  "Deletes the specified virtual network peering.",
  "Gets the specified virtual network peering.",
  "Creates or updates a peering in the specified virtual network.",
];

function text(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function failure(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

type Params = Record<string, string>;
type Query = CommonQuery & Record<string, QueryValue>;
type Invoke = (params: Params, query: Query, body: unknown) => Promise<unknown>;

function invokers(client: OrchidClient): readonly Invoke[] {
  const vnet = (p: Params): VirtualNetworkScope => p as unknown as VirtualNetworkScope;
  const subnet = (p: Params): SubnetScope => p as unknown as SubnetScope;
  const peering = (p: Params): PeeringScope => p as unknown as PeeringScope;
  return [
    (p, q) => client.virtualNetworksListAll(p as unknown as SubscriptionScope, q),
    (p, q) => client.virtualNetworksList(p as unknown as ResourceGroupScope, q),
    (p, q) => client.virtualNetworksDelete(vnet(p), q),
    (p, q) => client.virtualNetworksGet(vnet(p), q),
    (p, q, b) => client.virtualNetworksUpdateTags(vnet(p), b as TagsObject, q),
    (p, q, b) => client.virtualNetworksCreateOrUpdate(vnet(p), b as VirtualNetwork, q),
    (p, q) => client.virtualNetworksCheckIpAddressAvailability(vnet(p), q as unknown as { ipAddress: string }),
    (p, q) => client.subnetsList(vnet(p), q),
    (p, q) => client.subnetsDelete(subnet(p), q),
    (p, q) => client.subnetsGet(subnet(p), q),
    (p, q, b) => client.subnetsCreateOrUpdate(subnet(p), b as Subnet, q),
    (p, q, b) => client.subnetsPrepareNetworkPolicies(subnet(p), b as { serviceName?: string }, q),
    (p, q) => client.resourceNavigationLinksList(subnet(p), q),
    (p, q) => client.serviceAssociationLinksList(subnet(p), q),
    (p, q, b) => client.subnetsUnprepareNetworkPolicies(subnet(p), b as { serviceName?: string }, q),
    (p, q) => client.virtualNetworksListUsage(vnet(p), q),
    (p, q) => client.virtualNetworkPeeringsList(vnet(p), q),
    (p, q) => client.virtualNetworkPeeringsDelete(peering(p), q),
    (p, q) => client.virtualNetworkPeeringsGet(peering(p), q),
    (p, q, b) => client.virtualNetworkPeeringsCreateOrUpdate(peering(p), b as VirtualNetworkPeering, q),
  ];
}

function shape(path: string, index: number): Record<string, z.ZodTypeAny> {
  const fields: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{([A-Za-z0-9_]+)\}/g)) {
    const key = match[1] ?? "";
    fields[key] = PATH_PARAMS[key] ?? identifier("Path parameter");
  }
  Object.assign(fields, EXTRAS[index] ?? {});
  const body = BODIES[index];
  if (body) {
    fields.body = body;
  }
  fields.apiVersion = apiVersion;
  return fields;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const call = invokers(client);
  return SDK_ENDPOINTS.map((endpoint, index) => {
    const schema = z.object(shape(endpoint.path, index)).strict();
    const invoke = call[index];
    return {
      name: toolName(endpoint.operationId),
      description: `${DESCRIPTIONS[index] ?? endpoint.operationId} (${endpoint.method} ${endpoint.path})`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          guardPayload(input, MAX_DEPTH + 2);
        } catch (error) {
          return failure(error);
        }
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return failure(parsed.error);
        }
        let data: Record<string, unknown>;
        try {
          data = sanitizeJson(parsed.data) as Record<string, unknown>;
        } catch (error) {
          return failure(error);
        }
        const params: Params = {};
        const query: Query = {};
        for (const [key, value] of Object.entries(data)) {
          if (key === "body" || value === undefined) {
            continue;
          }
          if (PATH_PARAMS[key] !== undefined) {
            params[key] = String(value);
          } else {
            query[key] = value as QueryValue;
          }
        }
        if (!invoke) {
          return failure(new Error(`Unknown operation: ${endpoint.operationId}`));
        }
        try {
          return text(await invoke(params, query, data.body));
        } catch (error) {
          return failure(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      return tool ? tool.handler(input) : failure(new Error(`Unknown tool: ${name}`));
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Re-exported path expander so MCP consumers can resolve templated paths. */
export { expandPath };

export type { ClientOptions };
