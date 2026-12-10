import { z } from "zod";
import {
  ApiError,
  PublicIPAddressesClient,
  type PublicIPAddress,
  type PublicIPAddressListResult,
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

/** Semantic MCP server exposing every operation of the public IP address API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2017-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const publicIpAddressNameSchema = z.string().min(1).describe("The name of the public IP address.");
const expandSchema = z.string().optional().describe("Expands referenced resources.");

const dnsSettingsSchema = z
  .object({
    domainNameLabel: z.string().optional().describe("The domain name label of the DNS record."),
    fqdn: z.string().optional().describe("The fully qualified domain name of the A DNS record."),
    reverseFqdn: z.string().optional().describe("The reverse FQDN of the public IP address."),
  })
  .strict();

const propertiesSchema = z
  .object({
    dnsSettings: dnsSettingsSchema.optional().describe("DNS settings of the public IP address."),
    idleTimeoutInMinutes: z.number().int().optional().describe("The idle timeout of the public IP address."),
    ipAddress: z.string().optional().describe("The IP address associated with the public IP address resource."),
    provisioningState: z.string().optional().describe("The provisioning state of the public IP resource."),
    publicIPAddressVersion: z.string().optional().describe("The public IP address version: IPv4 or IPv6."),
    publicIPAllocationMethod: z.string().optional().describe("The public IP allocation method: Static or Dynamic."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the public IP resource."),
  })
  .strict();

const publicIPAddressSchema: z.ZodType<PublicIPAddress> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: propertiesSchema.optional().describe("Public IP address properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const publicIpKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
  })
  .strict();

const publicIpGetSchema = publicIpKeySchema.extend({ expand: expandSchema }).strict();

const publicIpCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    body: publicIPAddressSchema.describe("Parameters supplied to the create or update public IP address operation."),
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PublicIPAddressesClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_addresses_list_all",
      description: "Gets all the public IP addresses in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses",
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<PublicIPAddressListResult> => client.listAll(parsed.subscriptionId)
        ),
    },
    {
      name: "public_ip_addresses_list",
      description: "Gets all public IP addresses in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses",
      operationId: "PublicIPAddresses_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<PublicIPAddressListResult> =>
            client.list(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "public_ip_addresses_delete",
      description: "Deletes the specified public IP address.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      operationId: "PublicIPAddresses_Delete",
      inputSchema: publicIpKeySchema,
      handler: (input) =>
        run(publicIpKeySchema, input, async (parsed): Promise<null> => {
          await client.delete(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.publicIpAddressName
          );
          return null;
        }),
    },
    {
      name: "public_ip_addresses_get",
      description: "Gets the specified public IP address in a specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      operationId: "PublicIPAddresses_Get",
      inputSchema: publicIpGetSchema,
      handler: (input) =>
        run(
          publicIpGetSchema,
          input,
          async (parsed): Promise<PublicIPAddress> =>
            client.get(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.publicIpAddressName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description: "Creates or updates a static or dynamic public IP address.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}",
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: publicIpCreateSchema,
      handler: (input) =>
        run(
          publicIpCreateSchema,
          input,
          async (parsed): Promise<PublicIPAddress> =>
            client.createOrUpdate(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.publicIpAddressName,
              parsed.body
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PublicIPAddressesClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PublicIPAddressesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PublicIPAddressesClient());
