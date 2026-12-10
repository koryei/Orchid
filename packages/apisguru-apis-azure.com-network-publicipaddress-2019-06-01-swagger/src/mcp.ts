import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PublicIPAddress,
  type PublicIPAddressListResult,
  type TagsObject,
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

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_ALL = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const PATH_GROUP =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const PATH_ITEM = `${PATH_GROUP}/{publicIpAddressName}`;

const subscriptionId = z.string().min(1).describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const publicIpAddressName = z.string().min(1).describe("The name of the public IP address.");
const apiVersion = z.string().min(1).optional().describe("Client API version; defaults to 2019-06-01.");

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();
const groupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const itemFields = { subscriptionId, resourceGroupName, publicIpAddressName, apiVersion };

const getSchema = z.object({ ...itemFields, expand: z.string().min(1).optional().describe("Expands referenced resources.") }).strict();
const tagsSchema = z
  .object({ ...itemFields, tags: z.record(z.string()).optional().describe("Resource tags to patch.") })
  .strict();
const upsertSchema = z
  .object({
    ...itemFields,
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    zones: z.array(z.string()).optional(),
    tags: z.record(z.string()).optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).strict().optional(),
    properties: z.record(z.unknown()).optional().describe("Public IP address properties."),
  })
  .strict();
const deleteSchema = z.object({ ...itemFields }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

function addressParams(parsed: z.infer<typeof deleteSchema>) {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    publicIpAddressName: parsed.publicIpAddressName,
    apiVersion: parsed.apiVersion,
  };
}

function upsertBody(parsed: z.infer<typeof upsertSchema>): PublicIPAddress {
  const body: Record<string, unknown> = {};
  if (parsed.id !== undefined) body.id = parsed.id;
  if (parsed.location !== undefined) body.location = parsed.location;
  if (parsed.name !== undefined) body.name = parsed.name;
  if (parsed.type !== undefined) body.type = parsed.type;
  if (parsed.etag !== undefined) body.etag = parsed.etag;
  if (parsed.zones !== undefined) body.zones = parsed.zones;
  if (parsed.tags !== undefined) body.tags = parsed.tags;
  if (parsed.sku !== undefined) body.sku = parsed.sku;
  if (parsed.properties !== undefined) body.properties = parsed.properties;
  return body as PublicIPAddress;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_all_public_ip_addresses",
      description: "Gets all the public IP addresses in a subscription.",
      method: "GET",
      path: PATH_ALL,
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.listAllPublicIpAddresses(parsed)
        ),
    },
    {
      name: "list_public_ip_addresses",
      description: "Gets all public IP addresses in a resource group.",
      method: "GET",
      path: PATH_GROUP,
      operationId: "PublicIPAddresses_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.listPublicIpAddresses(parsed)
        ),
    },
    {
      name: "get_public_ip_address",
      description: "Gets the specified public IP address in a specified resource group.",
      method: "GET",
      path: PATH_ITEM,
      operationId: "PublicIPAddresses_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.getPublicIpAddress({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpAddressName: parsed.publicIpAddressName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "create_or_update_public_ip_address",
      description: "Creates or updates a static or dynamic public IP address.",
      method: "PUT",
      path: PATH_ITEM,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: upsertSchema,
      handler: (input) =>
        run(upsertSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.createOrUpdatePublicIpAddress(addressParams(parsed), upsertBody(parsed))
        ),
    },
    {
      name: "update_public_ip_address_tags",
      description: "Updates public IP address tags.",
      method: "PATCH",
      path: PATH_ITEM,
      operationId: "PublicIPAddresses_UpdateTags",
      inputSchema: tagsSchema,
      handler: (input) =>
        run(tagsSchema, input, async (parsed): Promise<PublicIPAddress> => {
          const body: TagsObject = { tags: parsed.tags };
          return client.updatePublicIpAddressTags(addressParams(parsed), body);
        }),
    },
    {
      name: "delete_public_ip_address",
      description: "Deletes the specified public IP address.",
      method: "DELETE",
      path: PATH_ITEM,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<undefined> => {
          await client.deletePublicIpAddress(addressParams(parsed));
          return undefined;
        }),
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
