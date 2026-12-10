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

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2017-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_ROOT = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_ROOT = `${SUBSCRIPTION_ROOT}/resourceGroups/{resourceGroupName}`;
const IP_ROOT = `${RESOURCE_GROUP_ROOT}/providers/Microsoft.Network/publicIPAddresses`;
const IP_PATH = `${IP_ROOT}/{publicIpAddressName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2017-09-01");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const publicIpAddressNameSchema = z.string().min(1).describe("The name of the public IP address");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as key/value pairs");

const ipAddressBodySchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema,
    etag: z.string().optional().describe("A unique read-only string for the resource"),
    properties: z
      .object({
        dnsSettings: z
          .object({
            domainNameLabel: z.string().optional(),
            fqdn: z.string().optional(),
            reverseFqdn: z.string().optional(),
          })
          .optional()
          .describe("Contains FQDN of the DNS record associated with the public IP address"),
        idleTimeoutInMinutes: z.number().int().optional().describe("The idle timeout of the public IP address"),
        ipAddress: z.string().optional().describe("The IP address associated with the resource"),
        ipConfiguration: z
          .object({ id: z.string().optional() })
          .optional()
          .describe("The IP configuration associated with the public IP address"),
        provisioningState: z.string().optional().describe("The provisioning state of the PublicIP resource"),
        publicIPAddressVersion: z
          .enum(["IPv4", "IPv6"])
          .optional()
          .describe("The public IP address version"),
        publicIPAllocationMethod: z
          .enum(["Static", "Dynamic"])
          .optional()
          .describe("The public IP allocation method"),
        resourceGuid: z.string().optional().describe("The resource GUID property of the public IP resource"),
      })
      .optional()
      .describe("Public IP address properties"),
    sku: z
      .object({ name: z.enum(["Basic", "Standard"]).optional() })
      .optional()
      .describe("SKU of a public IP address"),
    zones: z.array(z.string()).optional().describe("Availability zones of the public IP address"),
  })
  .describe("Public IP address resource");

const tagsBodySchema = z
  .object({
    tags: tagsSchema,
  })
  .describe("Tags object for patch operations");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = subscriptionSchema.extend({ resourceGroupName: resourceGroupNameSchema });

const addressNameSchema = resourceGroupSchema.extend({ publicIpAddressName: publicIpAddressNameSchema });

const listAllSchema = subscriptionSchema;

const listSchema = resourceGroupSchema;

const deleteSchema = addressNameSchema;

const getSchema = addressNameSchema.extend({
  $expand: z.string().optional().describe("Expands referenced resources"),
});

const createOrUpdateSchema = addressNameSchema.extend({ body: ipAddressBodySchema });

const updateTagsSchema = addressNameSchema.extend({ body: tagsBodySchema });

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
        "Gets all the public IP addresses in a subscription (GET Microsoft.Network/publicIPAddresses).",
      method: "GET",
      path: `${SUBSCRIPTION_ROOT}/providers/Microsoft.Network/publicIPAddresses`,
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
        "Gets all public IP addresses in a resource group (GET publicIPAddresses).",
      method: "GET",
      path: IP_ROOT,
      operationId: "PublicIPAddresses_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPAddressListResult> =>
          client.publicIPAddressesList(parsed)
        ),
    },
    {
      name: "public_ip_addresses_delete",
      description: "Deletes the specified public IP address (DELETE publicIPAddresses/{name}).",
      method: "DELETE",
      path: IP_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<undefined> => {
          await client.publicIPAddressesDelete(parsed);
          return undefined;
        }),
    },
    {
      name: "public_ip_addresses_get",
      description:
        "Gets the specified public IP address in a specified resource group (GET publicIPAddresses/{name}).",
      method: "GET",
      path: IP_PATH,
      operationId: "PublicIPAddresses_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPAddress> => client.publicIPAddressesGet(parsed)),
    },
    {
      name: "public_ip_addresses_update_tags",
      description: "Updates public IP address tags (PATCH publicIPAddresses/{name}).",
      method: "PATCH",
      path: IP_PATH,
      operationId: "PublicIPAddresses_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesUpdateTags(parsed)
        ),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description:
        "Creates or updates a static or dynamic public IP address (PUT publicIPAddresses/{name}).",
      method: "PUT",
      path: IP_PATH,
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
