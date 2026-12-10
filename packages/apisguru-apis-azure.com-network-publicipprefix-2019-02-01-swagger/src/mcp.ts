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

/** Semantic MCP server exposing every operation of the Azure Public IP Prefixes API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipprefix-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("The subscription credentials that uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const publicIpPrefixName = z.string().min(1).describe("The name of the public IP prefix.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override, defaults to 2019-02-01.");

const ipTag = z.object({
  ipTagType: z.string().optional().describe("The ipTag type, for example FirstPartyUsage."),
  tag: z.string().optional().describe("Value of the IpTag, for example SQL or Storage."),
});

const publicIpPrefixBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    etag: z
      .string()
      .optional()
      .describe("A unique read-only string that changes whenever the resource is updated."),
    zones: z
      .array(z.string())
      .optional()
      .describe("Availability zones denoting where the IP must come from."),
    sku: z.object({ name: z.string().optional() }).optional().describe("SKU of a public IP prefix."),
    properties: z
      .object({
        ipPrefix: z.string().optional().describe("The allocated prefix."),
        ipTags: z
          .array(ipTag)
          .optional()
          .describe("The list of tags associated with the public IP prefix."),
        prefixLength: z.number().optional().describe("The length of the public IP prefix."),
        publicIPAddressVersion: z.string().optional().describe("IP address version, IPv4 or IPv6."),
        provisioningState: z.string().optional().describe("The provisioning state of the resource."),
        resourceGuid: z.string().optional().describe("The resource GUID property."),
      })
      .optional()
      .describe("Public IP prefix properties."),
  })
  .describe("Public IP prefix resource payload.");

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();

const listSchema = z.object({ resourceGroupName, subscriptionId, apiVersion }).strict();

const getSchema = z
  .object({
    resourceGroupName,
    publicIpPrefixName,
    subscriptionId,
    apiVersion,
    expand: z.string().optional().describe("Expands referenced resources."),
  })
  .strict();

const createSchema = z
  .object({
    resourceGroupName,
    publicIpPrefixName,
    body: publicIpPrefixBody,
    subscriptionId,
    apiVersion,
  })
  .strict();

const updateSchema = z
  .object({
    resourceGroupName,
    publicIpPrefixName,
    body: z
      .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
      .describe("Tags object for patch operations."),
    subscriptionId,
    apiVersion,
  })
  .strict();

const deleteSchema = z
  .object({ resourceGroupName, publicIpPrefixName, subscriptionId, apiVersion })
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
  const scoped = (version: string | undefined): OrchidClient =>
    version === undefined ? client : client.withApiVersion(version);

  return [
    {
      name: "public_ip_prefixes_list_all",
      description: "Gets all the public IP prefixes in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes",
      operationId: "PublicIPPrefixes_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          scoped(parsed.apiVersion).listAllPublicIpPrefixes({
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "public_ip_prefixes_list",
      description: "Gets all the public IP prefixes in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes",
      operationId: "PublicIPPrefixes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          scoped(parsed.apiVersion).listPublicIpPrefixes({
            resourceGroupName: parsed.resourceGroupName,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "public_ip_prefixes_get",
      description: "Gets the specified public IP prefix in a specified resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          scoped(parsed.apiVersion).getPublicIpPrefix({
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            subscriptionId: parsed.subscriptionId,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "public_ip_prefixes_create_or_update",
      description: "Creates or updates a static or dynamic public IP prefix.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          scoped(parsed.apiVersion).createOrUpdatePublicIpPrefix({
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            body: parsed.body,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "public_ip_prefixes_update_tags",
      description: "Updates public IP prefix tags.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_UpdateTags",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          scoped(parsed.apiVersion).updatePublicIpPrefixTags({
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            body: parsed.body,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "public_ip_prefixes_delete",
      description: "Deletes the specified public IP prefix.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes/{publicIpPrefixName}",
      operationId: "PublicIPPrefixes_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await scoped(parsed.apiVersion).deletePublicIpPrefix({
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            subscriptionId: parsed.subscriptionId,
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
