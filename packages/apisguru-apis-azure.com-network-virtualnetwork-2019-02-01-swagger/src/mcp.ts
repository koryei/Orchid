/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure Network
 * management API (virtualNetworks, api-version 2019-02-01).
 *
 * Every operation exposed by {@link SDK_ENDPOINTS} becomes one tool with a
 * strict Zod `inputSchema` (generated from the path template, never typed out
 * by hand) and an executable `handler` wired to {@link AzureNetworkClient}.
 *
 * Untrusted arguments pass through {@link assertSafeInput} (prototype-pollution
 * keys, depth/node budgets, oversized strings) before Zod validation, and every
 * string field is length-capped with linear-time patterns only, so hostile
 * payloads cannot trigger ReDoS or a deep-nesting stack overflow.
 */
import { z } from "zod";
import { AzureNetworkClient, SDK_ENDPOINTS, paramNames } from "./client";
import { assertSafeInput } from "./guard";

/** A single MCP tool exposing one Azure management operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AzureNetworkClient) => Promise<unknown>;
}

// ---- parameter schemas ---------------------------------------------------

/** ARM resource name: letters, digits, dots, underscores, hyphens, parentheses. */
const ARM_NAME = /^[A-Za-z0-9._()-]+$/;

/** Length-capped ARM name schema (linear-time pattern, no nested quantifiers). */
const armName = (max: number, description: string): z.ZodString =>
  z.string().min(1).max(max).regex(ARM_NAME).describe(description);

/** Schemas for every path parameter of the OpenAPI document. */
const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  subscriptionId: z
    .string()
    .min(1)
    .max(128)
    .regex(/^[A-Za-z0-9._-]+$/)
    .optional()
    .describe("Azure subscription id; defaults to the client configuration"),
  resourceGroupName: armName(90, "Name of the resource group holding the virtual network"),
  virtualNetworkName: armName(64, "Name of the virtual network"),
  subnetName: armName(80, "Name of the subnet"),
  virtualNetworkPeeringName: armName(80, "Name of the virtual network peering"),
};

/** Optional client-level fields accepted by every tool. */
const COMMON_FIELDS = {
  subscriptionId: PATH_FIELDS["subscriptionId"] as z.ZodTypeAny,
  apiVersion: z
    .string()
    .min(1)
    .max(32)
    .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
    .optional()
    .describe("Client API version, e.g. 2019-02-01; defaults to the client configuration"),
};

/** Maximum number of entries accepted in a free-form tags record. */
const MAX_TAG_ENTRIES = 64;
/** Maximum length of a single tag key or value. */
const MAX_TAG_LENGTH = 256;

const tags = z
  .record(z.string().max(MAX_TAG_LENGTH), z.string().max(MAX_TAG_LENGTH))
  .refine((value) => Object.keys(value).length <= MAX_TAG_ENTRIES, {
    message: `A tags object accepts at most ${MAX_TAG_ENTRIES} entries`,
  })
  .refine(
    (value) => Object.keys(value).every((key) => key !== "__proto__" && key !== "constructor" && key !== "prototype"),
    { message: "Tag keys must not be prototype-mutating names" }
  )
  .describe("Resource tags as string key/value pairs");

const resourceEnvelope = {
  id: z.string().max(2048).optional().describe("Resource ID"),
  name: z.string().max(256).optional().describe("Resource name"),
  type: z.string().max(256).optional().describe("Resource type"),
  location: z.string().max(128).optional().describe("Resource location"),
  etag: z.string().max(256).optional().describe("A unique read-only string that changes whenever the resource is updated"),
  tags: tags.optional(),
};

const virtualNetworkBody = z
  .object({
    ...resourceEnvelope,
    properties: z
      .object({
        addressSpace: z.object({ addressPrefixes: z.array(z.string().max(128)).max(64).optional() }).strict().optional(),
        dhcpOptions: z.object({ dnsServers: z.array(z.string().max(256)).max(32).optional() }).strict().optional(),
        enableDdosProtection: z.boolean().optional(),
        enableVmProtection: z.boolean().optional(),
        resourceGuid: z.string().max(128).optional(),
        subnets: z.array(z.record(z.string(), z.unknown())).max(64).optional(),
        virtualNetworkPeerings: z.array(z.record(z.string(), z.unknown())).max(64).optional(),
      })
      .catchall(z.unknown())
      .optional(),
  })
  .catchall(z.unknown())
  .describe("Virtual Network resource");

const tagsObject = z.object({ tags: tags.optional() }).strict().describe("Tags object for patch operations");

const subnetBody = z
  .object({
    ...resourceEnvelope,
    properties: z
      .object({
        addressPrefix: z.string().max(128).optional(),
        addressPrefixes: z.array(z.string().max(128)).max(64).optional(),
        delegations: z.array(z.record(z.string(), z.unknown())).max(64).optional(),
        networkSecurityGroup: z.record(z.string(), z.unknown()).optional(),
        routeTable: z.record(z.string(), z.unknown()).optional(),
        serviceEndpoints: z.array(z.record(z.string(), z.unknown())).max(64).optional(),
      })
      .catchall(z.unknown())
      .optional(),
  })
  .catchall(z.unknown())
  .describe("Subnet in a virtual network resource");

const peeringBody = z
  .object({
    ...resourceEnvelope,
    properties: z
      .object({
        allowForwardedTraffic: z.boolean().optional(),
        allowGatewayTransit: z.boolean().optional(),
        allowVirtualNetworkAccess: z.boolean().optional(),
        peeringState: z.enum(["Initiated", "Connected", "Disconnected"]).optional(),
        remoteVirtualNetwork: z.record(z.string(), z.unknown()).optional(),
        useRemoteGateways: z.boolean().optional(),
      })
      .catchall(z.unknown())
      .optional(),
  })
  .catchall(z.unknown())
  .describe("Peerings in a virtual network resource");

const prepareNetworkPoliciesRequest = z
  .object({
    networkIntentPolicyConfigurations: z.array(z.record(z.string(), z.unknown())).max(32).optional(),
    resourceGroupName: z.string().max(90).optional(),
    serviceName: z.string().max(256).optional(),
  })
  .strict()
  .describe("Details of PrepareNetworkPolicies for a subnet");

/** Optional `$expand` field for read operations that accept it. */
const expand = z.string().min(1).max(256).describe("Expands referenced resources");

/** Optional query fields per operation id. */
const QUERY_FIELDS: Record<string, Record<string, z.ZodTypeAny>> = {
  getVirtualNetwork: { expand: expand.optional() },
  getSubnet: { expand: expand.optional() },
  checkIpAddressAvailability: {
    ipAddress: z.string().min(1).max(64).describe("The private IP address to be verified"),
  },
};

/** Required query parameters, in the positional order the SDK expects. */
const QUERY_ORDER: Record<string, readonly string[]> = { checkIpAddressAvailability: ["ipAddress"] };

/** Request body schemas per operation id. */
const BODY_FIELDS: Record<string, z.ZodTypeAny> = {
  createOrUpdateVirtualNetwork: virtualNetworkBody,
  updateVirtualNetworkTags: tagsObject,
  createOrUpdateSubnet: subnetBody,
  prepareNetworkPolicies: prepareNetworkPoliciesRequest,
  createOrUpdateVirtualNetworkPeering: peeringBody,
};

/** Human-readable description per operation id. */
const DESCRIPTIONS: Record<string, string> = {
  listAllVirtualNetworks: "Gets all virtual networks in a subscription.",
  listVirtualNetworks: "Gets all virtual networks in a resource group.",
  getVirtualNetwork: "Gets the specified virtual network, optionally expanding referenced resources.",
  createOrUpdateVirtualNetwork: "Creates or updates a virtual network in the specified resource group.",
  updateVirtualNetworkTags: "Updates the tags of a virtual network.",
  deleteVirtualNetwork: "Deletes the specified virtual network and all of its subnets and peerings.",
  checkIpAddressAvailability: "Checks whether a private IP address is available inside a virtual network.",
  listVirtualNetworkUsage: "Lists usage statistics of the subnets in a virtual network.",
  listSubnets: "Gets all subnets in a virtual network.",
  getSubnet: "Gets the specified subnet by virtual network and resource group.",
  createOrUpdateSubnet: "Creates or updates a subnet in the specified virtual network.",
  deleteSubnet: "Deletes the specified subnet from a virtual network.",
  prepareNetworkPolicies: "Prepares a subnet by applying network intent policies.",
  getResourceNavigationLinks: "Gets a list of resource navigation links for a subnet.",
  getServiceAssociationLinks: "Gets a list of service association links for a subnet.",
  listVirtualNetworkPeerings: "Gets all virtual network peerings in a virtual network.",
  getVirtualNetworkPeering: "Gets the specified virtual network peering.",
  createOrUpdateVirtualNetworkPeering: "Creates or updates a peering in the specified virtual network.",
  deleteVirtualNetworkPeering: "Deletes the specified virtual network peering.",
};

/** camelCase operation id to snake_case MCP tool name. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

type ClientMethod = (...args: unknown[]) => Promise<unknown>;

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair,
 * generated from the SDK endpoint manifest.
 */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const params = paramNames(endpoint.path);
  const body = BODY_FIELDS[endpoint.operationId];
  const query = QUERY_FIELDS[endpoint.operationId] ?? {};
  const shape: Record<string, z.ZodTypeAny> = { ...COMMON_FIELDS };
  for (const name of params) {
    const field = PATH_FIELDS[name];
    if (!field) {
      throw new Error(`No schema for path parameter ${name}`);
    }
    shape[name] = field;
  }
  Object.assign(shape, query);
  if (body) {
    shape["body"] = body;
  }
  const inputSchema = z.object(shape).strict();
  return {
    name: toolName(endpoint.operationId),
    description: DESCRIPTIONS[endpoint.operationId] ?? endpoint.operationId,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (args: unknown, client: AzureNetworkClient): Promise<unknown> => {
      assertSafeInput(args);
      const input = inputSchema.parse(args) as Record<string, unknown>;
      const call = (client as unknown as Record<string, ClientMethod>)[endpoint.operationId];
      if (!call) {
        throw new Error(`No SDK method for operation ${endpoint.operationId}`);
      }
      const positional: unknown[] = params.map((name) => input[name]);
      if (body) {
        positional.push(input["body"]);
      }
      for (const name of QUERY_ORDER[endpoint.operationId] ?? []) {
        positional.push(input[name]);
      }
      positional.push({
        subscriptionId: input["subscriptionId"],
        apiVersion: input["apiVersion"],
        expand: input["expand"],
      });
      return call.apply(client, positional);
    },
  };
});

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AzureNetworkClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
