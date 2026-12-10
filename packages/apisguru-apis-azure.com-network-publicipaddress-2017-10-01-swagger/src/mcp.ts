import { z } from "zod";
import {
  ApiError,
  AzClient,
  type ClientOptions,
  type IPAllocationMethod,
  type IPVersion,
  type PublicIPAddress,
  type PublicIPAddressListResult,
  type PublicIPAddressSkuName,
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

/** Semantic MCP server exposing every operation of the public IP addresses API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipaddress-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses";
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses";
const RESOURCE_PATH = `${COLLECTION_PATH}/{publicIpAddressName}`;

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
  .describe("Client API version, defaults to 2017-10-01");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a string key/value map");

const skuNameSchema = z
  .enum(["Basic", "Standard"])
  .optional()
  .describe("Name of the public IP address SKU");

const propertiesSchema = z
  .object({
    dnsSettings: z
      .object({
        domainNameLabel: z.string().optional().describe("Domain name label for the A DNS record"),
        fqdn: z.string().optional().describe("Fully qualified domain name of the A DNS record"),
        reverseFqdn: z.string().optional().describe("Reverse FQDN resolved by a PTR DNS record"),
      })
      .strict()
      .optional()
      .describe("Contains FQDN of the DNS record associated with the public IP address"),
    idleTimeoutInMinutes: z.number().int().optional().describe("Idle timeout of the public IP address"),
    ipAddress: z.string().optional().describe("The IP address associated with the resource"),
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
    publicIPAddressVersion: z
      .enum(["IPv4", "IPv6"])
      .optional()
      .describe("The public IP address version"),
    publicIPAllocationMethod: z
      .enum(["Static", "Dynamic"])
      .optional()
      .describe("The public IP allocation method"),
    resourceGuid: z.string().optional().describe("The resource GUID of the public IP resource"),
  })
  .strict()
  .optional()
  .describe("Public IP address properties");

const baseShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  apiVersion: apiVersionSchema,
} as const;

const listAllSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const listSchema = z.object({ ...baseShape }).strict();

const deleteSchema = z
  .object({ ...baseShape, publicIpAddressName: publicIpAddressNameSchema })
  .strict();

const getSchema = z
  .object({
    ...baseShape,
    publicIpAddressName: publicIpAddressNameSchema,
    $expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const updateTagsSchema = z
  .object({ ...baseShape, publicIpAddressName: publicIpAddressNameSchema, tags: tagsSchema })
  .strict();

const createOrUpdateSchema = z
  .object({
    ...baseShape,
    publicIpAddressName: publicIpAddressNameSchema,
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema,
    skuName: skuNameSchema,
    zones: z.array(z.string()).optional().describe("Availability zones of the public IP address"),
    properties: propertiesSchema,
  })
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

function addressBody(input: z.infer<typeof createOrUpdateSchema>): PublicIPAddress {
  const body: PublicIPAddress = {};
  if (input.location !== undefined) body.location = input.location;
  if (input.tags !== undefined) body.tags = input.tags;
  if (input.zones !== undefined) body.zones = input.zones;
  if (input.skuName !== undefined) body.sku = { name: input.skuName as PublicIPAddressSkuName };
  if (input.properties !== undefined) {
    body.properties = {
      ...input.properties,
      publicIPAddressVersion: input.properties.publicIPAddressVersion as IPVersion | undefined,
      publicIPAllocationMethod: input.properties.publicIPAllocationMethod as
        | IPAllocationMethod
        | undefined,
    };
  }
  return body;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AzClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_addresses_list_all",
      description:
        "Gets all the public IP addresses in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPAddresses).",
      method: "GET",
      path: ALL_PATH,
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
        "Gets all public IP addresses in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses).",
      method: "GET",
      path: COLLECTION_PATH,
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
        "Deletes the specified public IP address (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}).",
      method: "DELETE",
      path: RESOURCE_PATH,
      operationId: "PublicIPAddresses_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> => {
          await client.publicIPAddressesDelete(parsed);
        }),
    },
    {
      name: "public_ip_addresses_get",
      description:
        "Gets the specified public IP address in a specified resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}).",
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
      name: "public_ip_addresses_update_tags",
      description:
        "Updates public IP address tags (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}).",
      method: "PATCH",
      path: RESOURCE_PATH,
      operationId: "PublicIPAddresses_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPAddress> => {
          const body: TagsObject = parsed.tags === undefined ? {} : { tags: parsed.tags };
          return client.publicIPAddressesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpAddressName: parsed.publicIpAddressName,
            apiVersion: parsed.apiVersion,
            body,
          });
        }),
    },
    {
      name: "public_ip_addresses_create_or_update",
      description:
        "Creates or updates a static or dynamic public IP address (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPAddresses/{publicIpAddressName}).",
      method: "PUT",
      path: RESOURCE_PATH,
      operationId: "PublicIPAddresses_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPAddress> =>
          client.publicIPAddressesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpAddressName: parsed.publicIpAddressName,
            apiVersion: parsed.apiVersion,
            body: addressBody(parsed),
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AzClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AzClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AzClient());

export type { ClientOptions };
