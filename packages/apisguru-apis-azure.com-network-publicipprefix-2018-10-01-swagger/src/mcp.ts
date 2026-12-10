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

/** Semantic MCP server exposing every operation of the Public IP Prefix API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-publicipprefix-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/publicIPPrefixes";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/publicIPPrefixes";
const PREFIX_PATH = `${RESOURCE_GROUP_PATH}/{publicIpPrefixName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const publicIpPrefixNameSchema = z.string().min(1).describe("The name of the public IP prefix");

const ipTagSchema = z
  .object({
    ipTagType: z.string().optional().describe("The ipTag type, for example FirstPartyUsage"),
    tag: z.string().optional().describe("The value of the IP tag, for example SQL or Storage"),
  })
  .strict();

const subResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource ID"),
  })
  .strict();

const referencedPublicIpAddressSchema = z
  .object({
    id: z.string().optional().describe("The PublicIPAddress reference"),
  })
  .strict();

const publicIPPrefixPropertiesSchema = z
  .object({
    ipPrefix: z.string().optional().describe("The allocated prefix"),
    ipTags: z.array(ipTagSchema).optional().describe("The list of tags associated with the public IP prefix"),
    loadBalancerFrontendIpConfiguration: subResourceSchema.optional(),
    prefixLength: z.number().int().optional().describe("The length of the public IP prefix"),
    provisioningState: z.string().optional().describe("The provisioning state of the public IP prefix resource"),
    publicIPAddressVersion: z.enum(["IPv4", "IPv6"]).optional(),
    publicIPAddresses: z.array(referencedPublicIpAddressSchema).optional(),
    resourceGuid: z.string().optional(),
  })
  .strict();

const publicIPPrefixSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: publicIPPrefixPropertiesSchema.optional(),
    sku: z.object({ name: z.enum(["Standard"]).optional() }).strict().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    zones: z.array(z.string()).optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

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
    expand: z.string().optional().describe("Expands referenced resources"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const prefixSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    publicIpPrefixName: publicIpPrefixNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createOrUpdateSchema = prefixSchema
  .extend({
    body: publicIPPrefixSchema.describe("Parameters supplied to the create or update public IP prefix operation"),
  })
  .strict();

const updateTagsSchema = prefixSchema
  .extend({
    body: tagsObjectSchema.describe("Parameters supplied to update public IP prefix tags"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      description: `Gets all the public IP prefixes in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "PublicIPPrefixes_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          client.publicIpPrefixesListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_prefixes_list",
      description: `Gets all the public IP prefixes in a resource group from GET ${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "PublicIPPrefixes_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<PublicIPPrefixListResult> =>
          client.publicIpPrefixesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_prefixes_get",
      description: `Gets the specified public IP prefix in a specified resource group from GET ${PREFIX_PATH}.`,
      method: "GET",
      path: PREFIX_PATH,
      operationId: "PublicIPPrefixes_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.publicIpPrefixesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "public_ip_prefixes_create_or_update",
      description: `Creates or updates a static or dynamic public IP prefix from PUT ${PREFIX_PATH}.`,
      method: "PUT",
      path: PREFIX_PATH,
      operationId: "PublicIPPrefixes_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.publicIpPrefixesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              publicIpPrefixName: parsed.publicIpPrefixName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as PublicIPPrefix
          )
        ),
    },
    {
      name: "public_ip_prefixes_update_tags",
      description: `Updates public IP prefix tags from PATCH ${PREFIX_PATH}.`,
      method: "PATCH",
      path: PREFIX_PATH,
      operationId: "PublicIPPrefixes_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<PublicIPPrefix> =>
          client.publicIpPrefixesUpdateTags(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              publicIpPrefixName: parsed.publicIpPrefixName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as TagsObject
          )
        ),
    },
    {
      name: "public_ip_prefixes_delete",
      description: `Deletes the specified public IP prefix from DELETE ${PREFIX_PATH}.`,
      method: "DELETE",
      path: PREFIX_PATH,
      operationId: "PublicIPPrefixes_Delete",
      inputSchema: prefixSchema,
      handler: (input) =>
        run(prefixSchema, input, async (parsed): Promise<undefined> =>
          client.publicIpPrefixesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            publicIpPrefixName: parsed.publicIpPrefixName,
            apiVersion: parsed.apiVersion,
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
