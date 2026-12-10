/**
 * Semantic MCP (Model Context Protocol) server surface for the Azure Network
 * public IP address API (2017-06-01).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link PublicIPAddressesClient}.
 */
import { z } from "zod";
import { PublicIPAddressesClient } from "./client";

/** A single MCP tool exposing one public IP address operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: PublicIPAddressesClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: PublicIPAddressesClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: PublicIPAddressesClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const subscriptionId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9-]+$/)
  .describe("Microsoft Azure subscription identifier (GUID)");
const resourceGroupName = z.string().min(1).max(90).describe("Name of the Azure resource group");
const publicIpAddressName = z.string().min(1).max(80).describe("Name of the public IP address resource");
const expand = z.string().min(1).optional().describe("Expands referenced resources");

const ipVersion = z.enum(["IPv4", "IPv6"]).describe("Public IP address version");
const allocationMethod = z.enum(["Static", "Dynamic"]).describe("Public IP allocation method");

const dnsSettingsSchema = z
  .object({
    domainNameLabel: z.string().optional().describe("Domain name label used to build the regionalized FQDN"),
    fqdn: z.string().optional().describe("Fully qualified domain name of the A DNS record"),
    reverseFqdn: z.string().optional().describe("Reverse FQDN used for the PTR DNS record"),
  })
  .strict();

const propertiesSchema = z
  .object({
    dnsSettings: dnsSettingsSchema.optional(),
    idleTimeoutInMinutes: z.number().int().optional().describe("Idle timeout of the public IP address in minutes"),
    ipAddress: z.string().optional().describe("IP address associated with the resource"),
    ipConfiguration: z.object({ id: z.string().optional() }).strict().optional(),
    provisioningState: z
      .string()
      .optional()
      .describe("Provisioning state: Updating, Deleting or Failed"),
    publicIPAddressVersion: ipVersion.optional(),
    publicIPAllocationMethod: allocationMethod.optional(),
    resourceGuid: z.string().optional().describe("Resource GUID of the public IP resource"),
  })
  .strict();

const publicIPAddressSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("Read-only string that changes whenever the resource is updated"),
    properties: propertiesSchema.optional(),
    zones: z.array(z.string()).optional().describe("Availability zones the IP is allocated from"),
  })
  .strict()
  .describe("Public IP address resource payload");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "public_ip_addresses_list_all",
    description: "Gets all the public IP addresses in a subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
    inputSchema: z.object({ subscriptionId }).strict(),
    handler: (input, client) => client.listAll(input.subscriptionId),
  }),
  defineTool({
    name: "public_ip_addresses_list",
    description: "Gets all public IP addresses in a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
    inputSchema: z.object({ subscriptionId, resourceGroupName }).strict(),
    handler: (input, client) => client.list(input.subscriptionId, input.resourceGroupName),
  }),
  defineTool({
    name: "public_ip_addresses_delete",
    description: "Deletes the specified public IP address from a resource group.",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    inputSchema: z.object({ subscriptionId, resourceGroupName, publicIpAddressName }).strict(),
    handler: (input, client) =>
      client.delete(input.subscriptionId, input.resourceGroupName, input.publicIpAddressName),
  }),
  defineTool({
    name: "public_ip_addresses_get",
    description: "Gets the specified public IP address in a specified resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    inputSchema: z.object({ subscriptionId, resourceGroupName, publicIpAddressName, $expand: expand }).strict(),
    handler: (input, client) =>
      client.get(input.subscriptionId, input.resourceGroupName, input.publicIpAddressName, input.$expand),
  }),
  defineTool({
    name: "public_ip_addresses_create_or_update",
    description: "Creates or updates a static or dynamic public IP address.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
    inputSchema: z
      .object({ subscriptionId, resourceGroupName, publicIpAddressName, body: publicIPAddressSchema })
      .strict(),
    handler: (input, client) =>
      client.createOrUpdate(
        input.subscriptionId,
        input.resourceGroupName,
        input.publicIpAddressName,
        input.body
      ),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(
  name: string,
  args: unknown,
  client: PublicIPAddressesClient
): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
