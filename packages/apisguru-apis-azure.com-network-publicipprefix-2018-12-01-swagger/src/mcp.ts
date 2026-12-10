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

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipprefix-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const PREFIX_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const PREFIX_ITEM = `${PREFIX_BASE}/{publicIpPrefixName}`;
const SUBSCRIPTION_LIST = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";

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
  .describe("Client API version, defaults to 2018-12-01.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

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
    publicIpPrefixName: publicIpPrefixNameSchema,
    apiVersion: apiVersionSchema,
    $expand: z.string().min(1).optional().describe("Expands referenced resources."),
  })
  .strict();

const deleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpPrefixName: publicIpPrefixNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpPrefixName: publicIpPrefixNameSchema,
    apiVersion: apiVersionSchema,
    tags: tagsSchema.optional(),
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpPrefixName: publicIpPrefixNameSchema,
    apiVersion: apiVersionSchema,
    location: z.string().min(1).optional().describe("Resource location."),
    tags: tagsSchema.optional(),
    zones: z.array(z.string().min(1)).optional().describe("Availability zones for the allocated IP."),
    prefixLength: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("The length of the public IP prefix, e.g. 30."),
    publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional().describe("The public IP address version."),
    skuName: z.enum(["Standard"]).optional().describe("Name of the public IP prefix SKU."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
      description: `Gets all the public IP prefixes in a subscription from GET ${SUBSCRIPTION_LIST}.`,
      method: "GET",
      path: SUBSCRIPTION_LIST,
      operationId: "PublicIPPrefixes_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          client.listAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "public_ip_prefixes_list",
      description: `Gets all public IP prefixes in a resource group from GET ${PREFIX_BASE}.`,
      method: "GET",
      path: PREFIX_BASE,
      operationId: "PublicIPPrefixes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          client.list({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_prefixes_get",
      description: `Gets the specified public IP prefix in a specified resource group from GET ${PREFIX_ITEM}.`,
      method: "GET",
      path: PREFIX_ITEM,
      operationId: "PublicIPPrefixes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.get({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            apiVersion: parsed.apiVersion,
            expand: parsed.$expand,
          })
        ),
    },
    {
      name: "public_ip_prefixes_delete",
      description: `Deletes the specified public IP prefix from DELETE ${PREFIX_ITEM}.`,
      method: "DELETE",
      path: PREFIX_ITEM,
      operationId: "PublicIPPrefixes_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<{ deleted: true }> => {
          await client.remove({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
        }),
    },
    {
      name: "public_ip_prefixes_update_tags",
      description: `Updates public IP prefix tags from PATCH ${PREFIX_ITEM}.`,
      method: "PATCH",
      path: PREFIX_ITEM,
      operationId: "PublicIPPrefixes_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.updateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            apiVersion: parsed.apiVersion,
            body: { tags: parsed.tags },
          })
        ),
    },
    {
      name: "public_ip_prefixes_create_or_update",
      description: `Creates or updates a static or dynamic public IP prefix from PUT ${PREFIX_ITEM}.`,
      method: "PUT",
      path: PREFIX_ITEM,
      operationId: "PublicIPPrefixes_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.createOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            apiVersion: parsed.apiVersion,
            body: {
              location: parsed.location,
              tags: parsed.tags,
              zones: parsed.zones,
              properties:
                parsed.prefixLength === undefined && parsed.publicIPAddressVersion === undefined
                  ? undefined
                  : {
                      prefixLength: parsed.prefixLength,
                      publicIPAddressVersion: parsed.publicIPAddressVersion,
                    },
              sku: parsed.skuName === undefined ? undefined : { name: parsed.skuName },
            },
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
