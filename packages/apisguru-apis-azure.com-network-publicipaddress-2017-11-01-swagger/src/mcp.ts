import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type LongRunningOperationResult,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const publicIpAddressNameSchema = z.string().min(1).describe("The name of the public IP address");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2017-11-01");

const dnsSettingsSchema = z
  .object({
    domainNameLabel: z.string().optional(),
    fqdn: z.string().optional(),
    reverseFqdn: z.string().optional(),
  })
  .strict();

const publicIPAddressPropertiesSchema = z
  .object({
    dnsSettings: dnsSettingsSchema.optional(),
    idleTimeoutInMinutes: z.number().int().optional(),
    ipAddress: z.string().optional(),
    ipConfiguration: z.object({ id: z.string().optional() }).strict().optional(),
    ipTags: z
      .array(z.object({ ipTagType: z.string().optional(), tag: z.string().optional() }).strict())
      .optional(),
    provisioningState: z.string().optional(),
    publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
    publicIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const publicIPAddressSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: publicIPAddressPropertiesSchema.optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict().optional(),
    zones: z.array(z.string()).optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({ tags: z.record(z.string()).optional() })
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

const listAllSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    $expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    apiVersion: apiVersionSchema,
    body: publicIPAddressSchema.describe(
      "Parameters supplied to the create or update public IP address operation"
    ),
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    apiVersion: apiVersionSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update public IP address tags"),
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_addresses_list_all",
      description:
        "Gets all the public IP addresses in a subscription (GET publicIPAddresses at subscription scope).",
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
        "Gets all public IP addresses in a resource group (GET publicIPAddresses at resource group scope).",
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
        "Gets the specified public IP address in a specified resource group (GET publicIPAddresses/{publicIpAddressName}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesGet(parsed)
        ),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description:
        "Creates or updates a static or dynamic public IP address (PUT publicIPAddresses/{publicIpAddressName}).",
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
        "Updates public IP address tags (PATCH publicIPAddresses/{publicIpAddressName}).",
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
        "Deletes the specified public IP address (DELETE publicIPAddresses/{publicIpAddressName}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<LongRunningOperationResult> =>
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
