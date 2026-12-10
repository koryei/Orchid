import { z } from "zod";
import { ApiError, NetworkProfileClient, type ClientOptions, type NetworkProfile } from "./client";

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

/** Semantic MCP server exposing every operation of the networkProfile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2019-07-01-swagger";
const SERVER_VERSION = "2019-07-01";

const subscriptionId = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkProfileName = z.string().min(1).describe("The name of the NetworkProfile.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-07-01.");

const tagsObject = z
  .object({ tags: z.record(z.string(), z.string()).optional().describe("Resource tags.") })
  .strict();

const networkProfileBody = z
  .object({
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    tags: z.record(z.string(), z.string()).optional().describe("Resource tags."),
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    properties: z.record(z.string(), z.unknown()).optional().describe("Network profile properties."),
  })
  .strict();

const listAllSchema = z.object({ subscriptionId, apiVersion }).strict();

const listSchema = z.object({ subscriptionId, resourceGroupName, apiVersion }).strict();

const getSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkProfileName,
    expand: z.string().optional().describe("Expands referenced resources."),
    apiVersion,
  })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkProfileName,
    body: networkProfileBody.describe("Parameters supplied to the create or update network profile operation."),
    apiVersion,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    networkProfileName,
    body: tagsObject.describe("Parameters supplied to update network profile tags."),
    apiVersion,
  })
  .strict();

const deleteSchema = z.object({ subscriptionId, resourceGroupName, networkProfileName, apiVersion }).strict();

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
export function createMcpTools(client: NetworkProfileClient): readonly McpTool[] {
  return [
    {
      name: "networkProfiles_listAll",
      description:
        "Gets all the network profiles in a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, async (parsed) =>
          client.listAllNetworkProfiles(parsed.subscriptionId, {})
        ),
    },
    {
      name: "networkProfiles_list",
      description:
        "Gets all network profiles in a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed) =>
          client.listNetworkProfiles(parsed.subscriptionId, parsed.resourceGroupName, {})
        ),
    },
    {
      name: "networkProfiles_get",
      description:
        "Gets the specified network profile in a specified resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.getNetworkProfile(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkProfileName,
            { expand: parsed.expand, apiVersion: parsed.apiVersion },
            {}
          )
        ),
    },
    {
      name: "networkProfiles_createOrUpdate",
      description:
        "Creates or updates a network profile via PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.createOrUpdateNetworkProfile(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkProfileName,
            parsed.body,
            {}
          )
        ),
    },
    {
      name: "networkProfiles_updateTags",
      description:
        "Updates network profile tags via PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.updateNetworkProfileTags(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkProfileName,
            parsed.body,
            {}
          )
        ),
    },
    {
      name: "networkProfiles_delete",
      description:
        "Deletes the specified network profile via DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<undefined> => {
          await client.deleteNetworkProfile(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkProfileName,
            {}
          );
          return undefined;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: NetworkProfileClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new NetworkProfileClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new NetworkProfileClient());

export type { ClientOptions };
