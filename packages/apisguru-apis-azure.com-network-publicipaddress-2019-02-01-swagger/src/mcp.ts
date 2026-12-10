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

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_PATH = `${RESOURCE_GROUP_PATH}/{publicIpAddressName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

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
  .describe("Client API version, defaults to 2019-02-01");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags");

const publicIPAddressSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    tags: tagsSchema,
    etag: z.string().optional().describe("A unique read-only string that changes on update"),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional() })
      .optional()
      .describe("SKU of a public IP address"),
    zones: z.array(z.string()).optional().describe("Availability zones"),
    properties: z
      .object({
        idleTimeoutInMinutes: z.number().optional().describe("The idle timeout of the public IP"),
        ipAddress: z.string().optional().describe("The IP address associated with the resource"),
        ipTags: z
          .array(
            z.object({
              ipTagType: z.string().optional(),
              tag: z.string().optional(),
            })
          )
          .optional()
          .describe("The list of tags associated with the public IP address"),
        dnsSettings: z
          .object({
            domainNameLabel: z.string().optional(),
            fqdn: z.string().optional(),
            reverseFqdn: z.string().optional(),
          })
          .optional()
          .describe("Contains FQDN of the DNS record associated with the public IP address"),
        publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional().describe("IP address version"),
        publicIPAllocationMethod: z
          .enum(["Static", "Dynamic"])
          .optional()
          .describe("IP address allocation method"),
        provisioningState: z.string().optional().describe("The provisioning state"),
        resourceGuid: z.string().optional().describe("The resource GUID property"),
      })
      .optional()
      .describe("Public IP address properties"),
  })
  .strict()
  .describe("Public IP address resource");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  publicIpAddressName: publicIpAddressNameSchema,
  apiVersion: apiVersionSchema,
} as const;

const getSchema = z
  .object({ ...resourceScopeShape, $expand: z.string().optional().describe("Expands referenced resources") })
  .strict();

const createOrUpdateSchema = z
  .object({ ...resourceScopeShape, body: publicIPAddressSchema })
  .strict();

const updateTagsSchema = z
  .object({
    ...resourceScopeShape,
    body: z
      .object({ tags: tagsSchema })
      .strict()
      .describe("Tags object for patch operations"),
  })
  .strict();

const deleteSchema = z.object(resourceScopeShape).strict();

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
        "Gets all the public IP addresses in a subscription (GET publicIPAddresses, subscription scope).",
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "PublicIPAddresses_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<PublicIPAddressListResult> =>
            client.publicIPAddressesListAll(parsed)
        ),
    },
    {
      name: "public_ip_addresses_list",
      description:
        "Gets all public IP addresses in a resource group (GET publicIPAddresses, resource group scope).",
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "PublicIPAddresses_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<PublicIPAddressListResult> =>
            client.publicIPAddressesList(parsed)
        ),
    },
    {
      name: "public_ip_addresses_get",
      description:
        "Gets the specified public IP address in a specified resource group (GET publicIPAddresses/{publicIpAddressName}).",
      method: "GET",
      path: RESOURCE_PATH,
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
      path: RESOURCE_PATH,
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
      path: RESOURCE_PATH,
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
      path: RESOURCE_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => client.publicIPAddressesDelete(parsed)),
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
