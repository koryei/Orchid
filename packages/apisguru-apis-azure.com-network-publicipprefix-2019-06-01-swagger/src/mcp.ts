import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type PublicIpPrefix,
  type PublicIpPrefixListResult,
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

/** Semantic MCP server exposing every operation of the Public IP Prefix API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipprefix-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const publicIpPrefixNameSchema = z.string().min(1).describe("The name of the public IP prefix.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-06-01.");

const subscriptionScopeShape = {
  subscriptionId: subscriptionIdSchema,
  apiVersion: apiVersionSchema,
};

const resourceGroupScopeShape = {
  ...subscriptionScopeShape,
  resourceGroupName: resourceGroupNameSchema,
};

const prefixScopeShape = {
  ...resourceGroupScopeShape,
  publicIpPrefixName: publicIpPrefixNameSchema,
};

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

const publicIpPrefixSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    zones: z.array(z.string()).optional(),
    sku: z.object({ name: z.enum(["Standard"]).optional() }).strict().optional(),
    properties: z
      .object({
        ipPrefix: z.string().optional(),
        ipTags: z.array(z.object({ ipTagType: z.string().optional(), tag: z.string().optional() }).strict()).optional(),
        loadBalancerFrontendIpConfiguration: z.object({ id: z.string().optional() }).strict().optional(),
        prefixLength: z.number().int().optional(),
        provisioningState: z.string().optional(),
        publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
        publicIPAddresses: z.array(z.object({ id: z.string().optional() }).strict()).optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Public IP prefix resource.");

const listAllSchema = z.object(subscriptionScopeShape).strict();
const listSchema = z.object(resourceGroupScopeShape).strict();
const getSchema = z
  .object({
    ...prefixScopeShape,
    expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();
const deleteSchema = z.object(prefixScopeShape).strict();
const createOrUpdateSchema = z.object({ ...prefixScopeShape, body: publicIpPrefixSchema }).strict();
const updateTagsSchema = z.object({ ...prefixScopeShape, body: tagsObjectSchema }).strict();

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "public_ip_prefixes_list_all",
      description:
        "Gets all the public IP prefixes in a subscription. GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes",
      operationId: "PublicIPPrefixes_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
          input,
          async (parsed): Promise<PublicIpPrefixListResult> => client.listAllPublicIpPrefixes(parsed)
        ),
    },
    {
      name: "public_ip_prefixes_list",
      description:
        "Gets all public IP prefixes in a resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes",
      operationId: "PublicIPPrefixes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<PublicIpPrefixListResult> => client.listPublicIpPrefixes(parsed)
        ),
    },
    {
      name: "public_ip_prefixes_get",
      description:
        "Gets the specified public IP prefix in a specified resource group. GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIpPrefix> => client.getPublicIpPrefix(parsed)),
    },
    {
      name: "public_ip_prefixes_create_or_update",
      description:
        "Creates or updates a static or dynamic public IP prefix. PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<PublicIpPrefix> =>
            client.createOrUpdatePublicIpPrefix({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              publicIpPrefixName: parsed.publicIpPrefixName,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "public_ip_prefixes_update_tags",
      description:
        "Updates public IP prefix tags. PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<PublicIpPrefix> =>
            client.updatePublicIpPrefixTags({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              publicIpPrefixName: parsed.publicIpPrefixName,
              apiVersion: parsed.apiVersion,
              body: parsed.body as TagsObject,
            })
        ),
    },
    {
      name: "public_ip_prefixes_delete",
      description:
        "Deletes the specified public IP prefix. DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<undefined> => {
          await client.deletePublicIpPrefix(parsed);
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
