import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type NetworkProfile,
  type NetworkProfileListResult,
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

/** Semantic MCP server exposing every operation of the NetworkProfiles API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2018-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("Azure subscription id");
const resourceGroupName = z.string().min(1).describe("Resource group name");
const networkProfileName = z.string().min(1).describe("Network profile name");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2018-10-01");

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .describe("Tags object for patch operations");

const networkProfileSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    properties: z.object({}).passthrough().optional(),
  })
  .describe("Network profile resource");

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();

const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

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
    body: networkProfileSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkProfileName,
    apiVersion,
    body: tagsObjectSchema,
  })
  .strict();

const deleteSchema = z
  .object({ subscriptionId, resourceGroupName, networkProfileName, apiVersion })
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
      name: "network_profiles_list_all",
      description:
        "Gets all the network profiles in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed): Promise<NetworkProfileListResult> =>
          client.networkProfilesListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_profiles_list",
      description:
        "Gets all network profiles in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<NetworkProfileListResult> =>
          client.networkProfilesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_profiles_get",
      description:
        "Gets the specified network profile in a specified resource group (GET .../networkProfiles/{networkProfileName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.networkProfilesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            apiVersion: parsed.apiVersion,
            expand: parsed.expand,
          })
        ),
    },
    {
      name: "network_profiles_create_or_update",
      description:
        "Creates or updates a network profile (PUT .../networkProfiles/{networkProfileName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.networkProfilesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "network_profiles_update_tags",
      description:
        "Updates network profile tags (PATCH .../networkProfiles/{networkProfileName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.networkProfilesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as TagsObject,
          })
        ),
    },
    {
      name: "network_profiles_delete",
      description:
        "Deletes the specified network profile (DELETE .../networkProfiles/{networkProfileName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.networkProfilesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            apiVersion: parsed.apiVersion,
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
