import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PublicIPPrefix,
  type PublicIPPrefixListResult,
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

/** Semantic MCP server exposing every operation of the Azure Public IP Prefix API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipprefix-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z
  .string()
  .min(1)
  .optional()
  .describe("Azure resource group name (defaults to the client one)");
const publicIpPrefixName = z.string().min(1).describe("The name of the public IP prefix");

const ipTag = z
  .object({
    ipTagType: z.string().optional().describe("The IP tag type, e.g. FirstPartyUsage"),
    tag: z.string().optional().describe("The value of the IP tag, e.g. SQL"),
  })
  .strict();

const subResource = z.object({ id: z.string().optional().describe("Resource ID") }).strict();

const referencedPublicIpAddress = z
  .object({ id: z.string().optional().describe("The PublicIPAddress reference") })
  .strict();

const publicIpPrefixProperties = z
  .object({
    ipPrefix: z.string().optional().describe("The allocated prefix"),
    ipTags: z.array(ipTag).optional().describe("The list of tags associated with the public IP prefix"),
    loadBalancerFrontendIpConfiguration: subResource.optional(),
    prefixLength: z.number().int().optional().describe("The length of the public IP prefix"),
    provisioningState: z.enum(["Succeeded", "Updating", "Deleting", "Failed"]).optional(),
    publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional().describe("IP address version"),
    publicIPAddresses: z.array(referencedPublicIpAddress).optional(),
    resourceGuid: z.string().optional().describe("The resource GUID of the public IP prefix"),
  })
  .strict();

const publicIpPrefixSku = z
  .object({ name: z.literal("Standard").optional().describe("Name of a public IP prefix SKU") })
  .strict();

const publicIpPrefix = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    properties: publicIpPrefixProperties.optional(),
    sku: publicIpPrefixSku.optional(),
    zones: z.array(z.string()).optional().describe("Availability zones denoting the IP allocated for the resource"),
  })
  .strict();

const tagsObject = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags") })
  .strict();

const listAllSchema = z.object({ subscriptionId }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const itemSchema = z.object({ subscriptionId, resourceGroupName, publicIpPrefixName }).strict();
const getSchema = itemSchema.extend({ expand: z.string().optional().describe("Expands referenced resources") }).strict();
const updateTagsSchema = itemSchema.extend({ body: tagsObject }).strict();
const createOrUpdateSchema = itemSchema.extend({ body: publicIpPrefix }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_prefixes_list_all",
      description:
        "Gets all the public IP prefixes in a subscription: GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes",
      operationId: "PublicIPPrefixes_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
          input,
          async (parsed): Promise<PublicIPPrefixListResult> => client.listAllPublicIpPrefixes(parsed.subscriptionId)
        ),
    },
    {
      name: "public_ip_prefixes_list",
      description:
        "Gets all the public IP prefixes in a resource group: GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes",
      operationId: "PublicIPPrefixes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<PublicIPPrefixListResult> =>
            client.listPublicIpPrefixes({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "public_ip_prefixes_delete",
      description: "Deletes the specified public IP prefix.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_Delete",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<void> => {
          await client.deletePublicIpPrefix(parsed.publicIpPrefixName, {
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
          });
        }),
    },
    {
      name: "public_ip_prefixes_get",
      description: "Gets the specified public IP prefix in a specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<PublicIPPrefix> =>
            client.getPublicIpPrefix(parsed.publicIpPrefixName, {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              expand: parsed.expand,
            })
        ),
    },
    {
      name: "public_ip_prefixes_update_tags",
      description: "Updates public IP prefix tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<PublicIPPrefix> =>
            client.updatePublicIpPrefixTags(
              parsed.publicIpPrefixName,
              parsed.body as TagsObject,
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
              }
            )
        ),
    },
    {
      name: "public_ip_prefixes_create_or_update",
      description: "Creates or updates a static or dynamic public IP prefix.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<PublicIPPrefix> =>
            client.createOrUpdatePublicIpPrefix(
              parsed.publicIpPrefixName,
              parsed.body as PublicIPPrefix,
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
              }
            )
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
