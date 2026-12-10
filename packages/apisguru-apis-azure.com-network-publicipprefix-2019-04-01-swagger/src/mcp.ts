import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PublicIPPrefix,
  type PublicIPPrefixListResult,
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

/** Semantic MCP server exposing every operation of the Azure public IP prefix API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipprefix-2019-04-01-swagger";
const SERVER_VERSION = "2019-04-01";

const BASE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const ALL_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";
const ITEM_PATH = `${BASE_PATH}/{publicIpPrefixName}`;

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("Azure subscription id; defaults to the client subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const publicIpPrefixName = z.string().min(1).describe("The name of the public IP prefix");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const ipTagSchema = z
  .object({
    ipTagType: z.string().optional().describe("The ipTag type, for example FirstPartyUsage"),
    tag: z.string().optional().describe("The ipTag value, for example SQL or Storage"),
  })
  .strict();

const prefixPropertiesSchema = z
  .object({
    ipPrefix: z.string().optional().describe("The allocated prefix"),
    ipTags: z.array(ipTagSchema).optional().describe("Tags associated with the public IP prefix"),
    loadBalancerFrontendIpConfiguration: z
      .object({ id: z.string().optional() })
      .strict()
      .optional()
      .describe("Reference to the load balancer frontend IP configuration"),
    prefixLength: z.number().int().optional().describe("The length of the public IP prefix"),
    provisioningState: z.string().optional().describe("Provisioning state of the resource"),
    publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional().describe("IP address version"),
    publicIPAddresses: z
      .array(z.object({ id: z.string().optional() }).strict())
      .optional()
      .describe("Referenced public IP addresses"),
    resourceGuid: z.string().optional().describe("The resource GUID property"),
  })
  .strict();

const publicIPPrefixSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    etag: z.string().optional().describe("Read-only etag of the resource"),
    properties: prefixPropertiesSchema.optional(),
    sku: z.object({ name: z.enum(["Standard"]).optional() }).strict().optional(),
    zones: z.array(z.string()).optional().describe("Availability zones for the allocated IP"),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: tagsSchema.optional() }).strict();

const listAllSchema = z.object({ subscriptionId }).strict();

const listSchema = z.object({ subscriptionId, resourceGroupName }).strict();

const getSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    publicIpPrefixName,
    expand: z.string().min(1).optional().describe("Expands referenced resources"),
  })
  .strict();

const deleteSchema = z.object({ subscriptionId, resourceGroupName, publicIpPrefixName }).strict();

const updateTagsSchema = z
  .object({ subscriptionId, resourceGroupName, publicIpPrefixName, body: tagsObjectSchema })
  .strict();

const createOrUpdateSchema = z
  .object({ subscriptionId, resourceGroupName, publicIpPrefixName, body: publicIPPrefixSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
      description: "Gets all the public IP prefixes in a subscription.",
      method: "GET",
      path: ALL_PATH,
      operationId: "PublicIPPrefixes_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          client.listAll({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "public_ip_prefixes_list",
      description: "Gets all public IP prefixes in a resource group.",
      method: "GET",
      path: BASE_PATH,
      operationId: "PublicIPPrefixes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          client.list({ subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName })
        ),
    },
    {
      name: "public_ip_prefixes_get",
      description: "Gets the specified public IP prefix in a specified resource group.",
      method: "GET",
      path: ITEM_PATH,
      operationId: "PublicIPPrefixes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "public_ip_prefixes_create_or_update",
      description: "Creates or updates a static or dynamic public IP prefix.",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "PublicIPPrefixes_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "public_ip_prefixes_update_tags",
      description: "Updates public IP prefix tags.",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "PublicIPPrefixes_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.updateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            body: parsed.body,
          })
        ),
    },
    {
      name: "public_ip_prefixes_delete",
      description: "Deletes the specified public IP prefix.",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "PublicIPPrefixes_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.delete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
          });
          return "deleted";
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
