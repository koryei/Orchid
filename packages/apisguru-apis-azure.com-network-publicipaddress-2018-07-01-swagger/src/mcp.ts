import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type PublicIPAddress, type PublicIPAddressListResult } from "./client";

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

/** Semantic MCP server exposing every operation of the public IP addresses API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2018-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ADDRESS_PATH = `${RESOURCE_GROUP_PATH}/{publicIpAddressName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const publicIpAddressNameSchema = z.string().min(1).describe("The name of the public IP address");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-07-01");

const tagMapSchema = z.record(z.string()).describe("Resource tags");

const ipTagSchema = z
  .object({
    ipTagType: z.string().optional().describe("The ipTag type, for example FirstPartyUsage"),
    tag: z.string().optional().describe("The value of the IpTag, for example SQL or Storage"),
  })
  .strict();

const dnsSettingsSchema = z
  .object({
    domainNameLabel: z.string().optional().describe("Domain name label of the A DNS record"),
    fqdn: z.string().optional().describe("Fully qualified domain name of the A DNS record"),
    reverseFqdn: z.string().optional().describe("Reverse FQDN creating a PTR DNS record"),
  })
  .strict();

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID") }).strict();

const publicIPAddressSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    tags: tagMapSchema.optional(),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional().describe("Name of a public IP address SKU") })
      .strict()
      .optional(),
    zones: z.array(z.string()).optional().describe("Availability zones denoting where the IP comes from"),
    properties: z
      .object({
        dnsSettings: dnsSettingsSchema.optional(),
        idleTimeoutInMinutes: z.number().int().optional().describe("The idle timeout of the public IP address"),
        ipAddress: z.string().optional().describe("The IP address associated with the resource"),
        ipConfiguration: subResourceSchema.optional(),
        ipTags: z.array(ipTagSchema).optional(),
        provisioningState: z.string().optional(),
        publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
        publicIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        publicIPPrefix: subResourceSchema.optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = subscriptionSchema
  .extend({ resourceGroupName: resourceGroupNameSchema })
  .strict();

const addressSchema = resourceGroupSchema
  .extend({ publicIpAddressName: publicIpAddressNameSchema })
  .strict();

const getSchema = addressSchema
  .extend({ $expand: z.string().optional().describe("Expands referenced resources") })
  .strict();

const tagBodySchema = z
  .object({ tags: tagMapSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const createOrUpdateSchema = addressSchema
  .extend({ body: publicIPAddressSchema.describe("Parameters supplied to the create or update operation") })
  .strict();

const updateTagsSchema = addressSchema
  .extend({ body: tagBodySchema.describe("Parameters supplied to update public IP address tags") })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_addresses_list_all",
      description:
        "Get all public IP addresses in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses).",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PublicIPAddressListResult> => client.listAll(parsed)),
    },
    {
      name: "public_ip_addresses_list",
      description:
        "Get all public IP addresses in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses).",
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "PublicIPAddresses_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<PublicIPAddressListResult> => client.list(parsed)),
    },
    {
      name: "public_ip_addresses_get",
      description:
        "Get the specified public IP address in a resource group (GET .../publicIPAddresses/{publicIpAddressName}).",
      method: "GET",
      path: ADDRESS_PATH,
      operationId: "PublicIPAddresses_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPAddress> => client.get(parsed)),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description:
        "Create or update a static or dynamic public IP address (PUT .../publicIPAddresses/{publicIpAddressName}).",
      method: "PUT",
      path: ADDRESS_PATH,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPAddress> => client.createOrUpdate(parsed)),
    },
    {
      name: "public_ip_addresses_update_tags",
      description:
        "Update public IP address tags (PATCH .../publicIPAddresses/{publicIpAddressName}).",
      method: "PATCH",
      path: ADDRESS_PATH,
      operationId: "PublicIPAddresses_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPAddress> => client.updateTags(parsed)),
    },
    {
      name: "public_ip_addresses_delete",
      description:
        "Delete the specified public IP address (DELETE .../publicIPAddresses/{publicIpAddressName}).",
      method: "DELETE",
      path: ADDRESS_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: addressSchema,
      handler: (input) => run(addressSchema, input, async (parsed): Promise<void> => client.delete(parsed)),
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
