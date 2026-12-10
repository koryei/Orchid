import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type OperationOutcome,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2018-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH = `${LIST_PATH}/{publicIpAddressName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group");

const publicIpAddressNameSchema = z
  .string()
  .min(1)
  .describe("The name of the public IP address");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-01-01");

const scopeSchema = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const itemScopeSchema = {
  ...scopeSchema,
  resourceGroupName: resourceGroupNameSchema,
  publicIpAddressName: publicIpAddressNameSchema,
};

const ipTagSchema = z
  .object({
    ipTagType: z.string().optional().describe("The IP tag type, for example FirstPartyUsage"),
    tag: z.string().optional().describe("Value of the IP tag, for example SQL or Storage"),
  })
  .passthrough();

const dnsSettingsSchema = z
  .object({
    domainNameLabel: z.string().optional().describe("Domain name label of the public IP address"),
    fqdn: z.string().optional().describe("Fully qualified domain name of the A DNS record"),
    reverseFqdn: z.string().optional().describe("Reverse FQDN used for the PTR DNS record"),
  })
  .passthrough();

const propertiesSchema = z
  .object({
    dnsSettings: dnsSettingsSchema.optional(),
    idleTimeoutInMinutes: z.number().int().optional().describe("Idle timeout in minutes"),
    ipAddress: z.string().optional().describe("The IP address associated with the resource"),
    ipConfiguration: z.object({ id: z.string().optional() }).passthrough().optional(),
    ipTags: z.array(ipTagSchema).optional(),
    provisioningState: z.string().optional(),
    publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
    publicIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
    resourceGuid: z.string().optional(),
  })
  .passthrough();

const publicIpAddressSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional(),
    properties: propertiesSchema.optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).passthrough().optional(),
    zones: z.array(z.string()).optional(),
  })
  .passthrough();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const listAllSchema = z.object({ ...scopeSchema }).strict();

const listSchema = z
  .object({
    ...scopeSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const getSchema = z
  .object({
    ...itemScopeSchema,
    $expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...itemScopeSchema,
    body: publicIpAddressSchema.describe("Parameters supplied to create or update the public IP address"),
  })
  .strict();

const updateTagsSchema = z
  .object({
    ...itemScopeSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update public IP address tags"),
  })
  .strict();

const deleteSchema = z.object({ ...itemScopeSchema }).strict();

function textResult(data: unknown): McpToolResult {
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
        "List every public IP address in an Azure subscription with the Network resource provider (GET publicIPAddresses).",
      method: "GET",
      path: LIST_ALL_PATH,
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
        "List the public IP addresses of one resource group, following the Azure nextLink paging contract (GET publicIPAddresses in a resource group).",
      method: "GET",
      path: LIST_PATH,
      operationId: "PublicIPAddresses_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesList(parsed)
        ),
    },
    {
      name: "public_ip_addresses_get",
      description:
        "Get a single public IP address of a resource group, optionally expanding referenced resources (GET publicIPAddresses/{publicIpAddressName}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPAddress> => client.publicIPAddressesGet(parsed)),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description:
        "Create or update a static or dynamic public IP address, waiting for the long-running operation to finish (PUT publicIPAddresses/{publicIpAddressName}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesCreateOrUpdate(parsed)
        ),
    },
    {
      name: "public_ip_addresses_update_tags",
      description:
        "Update the tags of an existing public IP address (PATCH publicIPAddresses/{publicIpAddressName}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesUpdateTags(parsed)
        ),
    },
    {
      name: "public_ip_addresses_delete",
      description:
        "Delete a public IP address and resolve once the long-running delete operation completes (DELETE publicIPAddresses/{publicIpAddressName}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<OperationOutcome> =>
          client.publicIPAddressesDelete(parsed)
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
