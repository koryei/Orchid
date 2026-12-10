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

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const GROUP_COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const ITEM_PATH = `${GROUP_COLLECTION_PATH}/{publicIpAddressName}`;

const tagsSchema = z.record(z.string()).describe("Resource tags");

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
  .describe("Client API version, defaults to 2018-04-01");

const publicIPAddressSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("Unique read-only string that changes on update"),
    properties: z
      .object({
        dnsSettings: z
          .object({
            domainNameLabel: z.string().optional(),
            fqdn: z.string().optional(),
            reverseFqdn: z.string().optional(),
          })
          .strict()
          .optional()
          .describe("FQDN settings of the DNS record associated with the public IP address"),
        idleTimeoutInMinutes: z.number().int().optional().describe("Idle timeout in minutes"),
        ipAddress: z.string().optional().describe("The IP address associated with the resource"),
        ipConfiguration: z.object({ id: z.string().optional() }).strict().optional(),
        ipTags: z
          .array(z.object({ ipTagType: z.string().optional(), tag: z.string().optional() }).strict())
          .optional()
          .describe("The list of tags associated with the public IP address"),
        provisioningState: z.string().optional().describe("Provisioning state of the resource"),
        publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
        publicIPAllocationMethod: z.enum(["Static", "Dynamic"]).optional(),
        resourceGuid: z.string().optional().describe("The resource GUID property"),
      })
      .strict()
      .optional()
      .describe("Public IP address properties"),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional() })
      .strict()
      .optional()
      .describe("SKU of the public IP address"),
    zones: z
      .array(z.string())
      .optional()
      .describe("Availability zones denoting where the IP address must come from"),
  })
  .strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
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

const getSchema = itemSchema.extend({
  $expand: z.string().optional().describe("Expands referenced resources"),
});

const putSchema = itemSchema.extend({
  body: publicIPAddressSchema.describe(
    "Parameters supplied to the create or update public IP address operation"
  ),
});

const patchSchema = itemSchema.extend({
  body: z
    .object({ tags: tagsSchema.optional() })
    .strict()
    .describe("Parameters supplied to update public IP address tags"),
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
        "List every public IP address in an Azure subscription, pageable through nextLink (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesListAll(parsed)
        ),
    },
    {
      name: "public_ip_addresses_list",
      description:
        "List every public IP address inside one resource group, pageable through nextLink (GET resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses).",
      method: "GET",
      path: GROUP_COLLECTION_PATH,
      operationId: "PublicIPAddresses_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesList(parsed)
        ),
    },
    {
      name: "public_ip_addresses_get",
      description:
        "Get a single public IP address, optionally expanding referenced resources (GET publicIPAddresses/{publicIpAddressName}).",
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
        "Create or update a static or dynamic public IP address (PUT publicIPAddresses/{publicIpAddressName}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: putSchema,
      handler: (input) =>
        run(putSchema, input, async (parsed): Promise<PublicIPAddress> =>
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
      inputSchema: patchSchema,
      handler: (input) =>
        run(patchSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesUpdateTags(parsed)
        ),
    },
    {
      name: "public_ip_addresses_delete",
      description:
        "Delete a public IP address; resolves once Azure accepts the long-running deletion (DELETE publicIPAddresses/{publicIpAddressName}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<void> => client.publicIPAddressesDelete(parsed)),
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
