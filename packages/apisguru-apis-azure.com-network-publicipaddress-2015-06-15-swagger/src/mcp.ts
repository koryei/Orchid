import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the public IP addresses API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2015-06-15-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ADDRESS_PATH = `${GROUP_PATH}/{publicIpAddressName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2015-06-15");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const publicIpAddressNameSchema = z.string().min(1).describe("The name of the public IP address");

const dnsSettingsSchema = z
  .object({
    domainNameLabel: z.string().optional().describe("The domain name label of the DNS record"),
    fqdn: z.string().optional().describe("The fully qualified domain name of the A DNS record"),
    reverseFqdn: z.string().optional().describe("The reverse FQDN of the PTR DNS record"),
  })
  .strict();

const propertiesSchema = z
  .object({
    dnsSettings: dnsSettingsSchema.optional().describe("DNS settings of the public IP address"),
    idleTimeoutInMinutes: z.number().int().optional().describe("The idle timeout of the public IP address"),
    ipAddress: z.string().optional().describe("The allocated IP address"),
    ipConfiguration: z
      .record(z.unknown())
      .optional()
      .describe("The IP configuration referencing this public IP address"),
    provisioningState: z.string().optional().describe("The provisioning state of the PublicIP resource"),
    publicIPAllocationMethod: z
      .enum(["Static", "Dynamic"])
      .optional()
      .describe("The public IP allocation method"),
    resourceGuid: z.string().optional().describe("The resource GUID property of the public IP resource"),
  })
  .strict();

const publicIPAddressSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    id: z.string().optional().describe("Resource identifier"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    properties: propertiesSchema.optional().describe("Public IP address properties"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
  })
  .strict();

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listSchema = listAllSchema.extend({ resourceGroupName: resourceGroupNameSchema });

const addressSchema = listSchema.extend({ publicIpAddressName: publicIpAddressNameSchema });

const getSchema = addressSchema.extend({
  $expand: z.string().optional().describe("Expands referenced resources"),
});

const createOrUpdateSchema = addressSchema.extend({
  body: publicIPAddressSchema.describe("Parameters supplied to the create or update public IP address operation"),
});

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
        "Gets all the public IP addresses in a subscription (GET publicIPAddresses).",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesListAll(parsed)
        ),
    },
    {
      name: "public_ip_addresses_list",
      description:
        "Gets all public IP addresses in a resource group (GET publicIPAddresses in a resource group).",
      method: "GET",
      path: GROUP_PATH,
      operationId: "PublicIPAddresses_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesList(parsed)
        ),
    },
    {
      name: "public_ip_addresses_delete",
      description:
        "Deletes the specified public IP address (DELETE publicIPAddresses/{publicIpAddressName}).",
      method: "DELETE",
      path: ADDRESS_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: addressSchema,
      handler: (input) => run(addressSchema, input, async (parsed): Promise<void> => {
        await client.publicIPAddressesDelete(parsed);
      }),
    },
    {
      name: "public_ip_addresses_get",
      description:
        "Gets the specified public IP address in a specified resource group (GET publicIPAddresses/{publicIpAddressName}).",
      method: "GET",
      path: ADDRESS_PATH,
      operationId: "PublicIPAddresses_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPAddress> => client.publicIPAddressesGet(parsed)),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description:
        "Creates or updates a static or dynamic public IP address (PUT publicIPAddresses/{publicIpAddressName}).",
      method: "PUT",
      path: ADDRESS_PATH,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesCreateOrUpdate(parsed)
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
