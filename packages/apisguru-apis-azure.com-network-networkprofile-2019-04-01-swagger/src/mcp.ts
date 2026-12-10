import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkProfile,
  type NetworkProfileListResult,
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

/** Semantic MCP server exposing every operation of the Azure network profile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2019-04-01-swagger";
const SERVER_VERSION = "2019-04-01";

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription ID");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const networkProfileName = z.string().min(1).describe("The name of the network profile");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-04-01");

const tags = z.record(z.string()).describe("Resource tags");

const nested = z.record(z.unknown());

const networkProfileSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: tags.optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z
      .object({
        containerNetworkInterfaceConfigurations: z.array(nested).optional(),
        containerNetworkInterfaces: z.array(nested).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId, apiVersion }).strict();

const resourceGroupSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const profileSchema = z
  .object({ subscriptionId, resourceGroupName, networkProfileName, apiVersion })
  .strict();

const getSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkProfileName,
    apiVersion,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkProfileName,
    apiVersion,
    body: networkProfileSchema.describe("Parameters supplied to the create or update operation"),
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkProfileName,
    apiVersion,
    body: z
      .object({ tags: tags.optional() })
      .strict()
      .describe("Tags object for patch operations"),
  })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "network_profiles_list_all",
      description:
        "Gets all the network profiles in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<NetworkProfileListResult> =>
          client.listAllNetworkProfiles(parsed)
        ),
    },
    {
      name: "network_profiles_list",
      description:
        "Gets all network profiles in a resource group (GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_List",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<NetworkProfileListResult> =>
          client.listNetworkProfiles(parsed)
        ),
    },
    {
      name: "network_profiles_get",
      description:
        "Gets the specified network profile in a specified resource group (GET .../networkProfiles/{networkProfileName}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "NetworkProfiles_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (parsed): Promise<NetworkProfile> => client.getNetworkProfile(parsed)),
    },
    {
      name: "network_profiles_create_or_update",
      description:
        "Creates or updates a network profile (PUT .../networkProfiles/{networkProfileName}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed): Promise<NetworkProfile> =>
          client.createOrUpdateNetworkProfile(parsed)
        ),
    },
    {
      name: "network_profiles_update_tags",
      description: "Updates network profile tags (PATCH .../networkProfiles/{networkProfileName}).",
      method: "PATCH",
      path: ITEM_PATH,
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, (parsed): Promise<NetworkProfile> =>
          client.updateNetworkProfileTags(parsed)
        ),
    },
    {
      name: "network_profiles_delete",
      description:
        "Deletes the specified network profile (DELETE .../networkProfiles/{networkProfileName}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "NetworkProfiles_Delete",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<string> => {
          await client.deleteNetworkProfile(parsed);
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
