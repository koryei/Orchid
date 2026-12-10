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

/** Semantic MCP server exposing every operation of the public IP prefix API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipprefix-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PREFIXES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";
const GROUP_PREFIXES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const SINGLE_PREFIX = `${GROUP_PREFIXES}/{publicIpPrefixName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const publicIpPrefixName = z.string().min(1).describe("The name of the public IP prefix.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override, defaults to 2019-08-01.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();
const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();
const deleteSchema = z.object({ subscriptionId, resourceGroupName, publicIpPrefixName, apiVersion }).strict();
const getSchema = z
  .object({ subscriptionId, resourceGroupName, publicIpPrefixName, expand: z.string().optional(), apiVersion })
  .strict();
const updateTagsSchema = z
  .object({ subscriptionId, resourceGroupName, publicIpPrefixName, tags: tagsSchema, apiVersion })
  .strict();
const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    publicIpPrefixName,
    body: z
      .object({
        location: z.string().optional(),
        tags: tagsSchema.optional(),
        zones: z.array(z.string()).optional(),
        sku: z.object({ name: z.string().optional() }).optional(),
        properties: z
          .object({
            ipPrefix: z.string().optional(),
            prefixLength: z.number().int().optional(),
            publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
          })
          .strict()
          .optional(),
      })
      .strict(),
    apiVersion,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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
        "Gets all the public IP prefixes in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes.",
      method: "GET",
      path: SUBSCRIPTION_PREFIXES,
      operationId: "PublicIPPrefixes_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(
          listAllSchema,
          input,
          async (parsed): Promise<PublicIPPrefixListResult> =>
            client.listAll(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "public_ip_prefixes_list",
      description:
        "Gets all the public IP prefixes in a resource group from GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes.",
      method: "GET",
      path: GROUP_PREFIXES,
      operationId: "PublicIPPrefixes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<PublicIPPrefixListResult> =>
            client.list(
              { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "public_ip_prefixes_delete",
      description:
        "Deletes the specified public IP prefix from DELETE .../publicIPPrefixes/{publicIpPrefixName} (long running operation).",
      method: "DELETE",
      path: SINGLE_PREFIX,
      operationId: "PublicIPPrefixes_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<void> =>
          client.delete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              publicIpPrefixName: parsed.publicIpPrefixName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "public_ip_prefixes_get",
      description:
        "Gets the specified public IP prefix in a resource group from GET .../publicIPPrefixes/{publicIpPrefixName}.",
      method: "GET",
      path: SINGLE_PREFIX,
      operationId: "PublicIPPrefixes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<PublicIPPrefix> =>
            client.get(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                publicIpPrefixName: parsed.publicIpPrefixName,
              },
              { expand: parsed.expand },
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "public_ip_prefixes_update_tags",
      description:
        "Updates public IP prefix tags via PATCH .../publicIPPrefixes/{publicIpPrefixName}.",
      method: "PATCH",
      path: SINGLE_PREFIX,
      operationId: "PublicIPPrefixes_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(
          updateTagsSchema,
          input,
          async (parsed): Promise<PublicIPPrefix> => {
            const body: TagsObject = { tags: parsed.tags };
            return client.updateTags(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                publicIpPrefixName: parsed.publicIpPrefixName,
              },
              body,
              { apiVersion: parsed.apiVersion }
            );
          }
        ),
    },
    {
      name: "public_ip_prefixes_create_or_update",
      description:
        "Creates or updates a static or dynamic public IP prefix via PUT .../publicIPPrefixes/{publicIpPrefixName}.",
      method: "PUT",
      path: SINGLE_PREFIX,
      operationId: "PublicIPPrefixes_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed): Promise<PublicIPPrefix> =>
            client.createOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                publicIpPrefixName: parsed.publicIpPrefixName,
              },
              parsed.body,
              { apiVersion: parsed.apiVersion }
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
