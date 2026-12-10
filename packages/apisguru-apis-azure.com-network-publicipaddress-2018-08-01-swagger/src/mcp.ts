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

/** Semantic MCP server exposing every public IP address operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH = `${COLLECTION_PATH}/{publicIpAddressName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-08-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const publicIpAddressNameSchema = z.string().min(1).describe("The name of the public IP address");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags applied to the public IP address");

const publicIpAddressSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    tags: tagsSchema,
    etag: z.string().optional(),
    zones: z.array(z.string()).optional(),
    sku: z.object({ name: z.enum(["Basic", "Standard"]).optional() }).optional(),
    properties: z
      .object({
        dnsSettings: z
          .object({
            domainNameLabel: z.string().optional(),
            fqdn: z.string().optional(),
            reverseFqdn: z.string().optional(),
          })
          .optional(),
        idleTimeoutInMinutes: z.number().int().optional(),
        ipAddress: z.string().optional(),
        ipConfiguration: z.object({ id: z.string().optional() }).optional(),
        ipTags: z
          .array(z.object({ ipTagType: z.string().optional(), tag: z.string().optional() }))
          .optional(),
        provisioningState: z.string().optional(),
        publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
        publicIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        publicIPPrefix: z.object({ id: z.string().optional() }).optional(),
        resourceGuid: z.string().optional(),
      })
      .optional(),
  })
  .describe("Public IP address resource to create or update");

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
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    body: z
      .object({ tags: tagsSchema })
      .describe("Parameters supplied to update public IP address tags"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpAddressName: publicIpAddressNameSchema,
    body: publicIpAddressSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_addresses_list_all",
      description: `Gets all the public IP addresses in a subscription from GET ${LIST_ALL_PATH}.`,
      method: "GET",
      path: LIST_ALL_PATH,
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIpAddressesListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_addresses_list",
      description: `Gets all public IP addresses in a resource group from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "PublicIPAddresses_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIpAddressesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_addresses_get",
      description: `Gets the specified public IP address in a specified resource group from GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIpAddressesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpAddressName: parsed.publicIpAddressName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description: `Creates or updates a static or dynamic public IP address from PUT ${ITEM_PATH}.`,
      method: "PUT",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIpAddressesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpAddressName: parsed.publicIpAddressName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_addresses_update_tags",
      description: `Updates public IP address tags from PATCH ${ITEM_PATH}.`,
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIpAddressesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpAddressName: parsed.publicIpAddressName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_addresses_delete",
      description: `Deletes the specified public IP address from DELETE ${ITEM_PATH}.`,
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<PublicIPAddress | undefined> =>
          client.publicIpAddressesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpAddressName: parsed.publicIpAddressName,
            apiVersion: parsed.apiVersion,
          })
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
