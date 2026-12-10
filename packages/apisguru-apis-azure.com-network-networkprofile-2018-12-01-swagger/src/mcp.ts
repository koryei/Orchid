import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Network Profile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2018-12-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The Microsoft Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const networkProfileName = z.string().min(1).describe("The name of the network profile.");
const apiVersion = z.string().min(1).optional().describe("Client API version, defaults to 2018-12-01.");

const tagsObject = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags applied to the network profile."),
  })
  .strict();

const networkProfileBody = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    etag: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        containerNetworkInterfaceConfigurations: z.array(z.record(z.unknown())).optional(),
        containerNetworkInterfaces: z.array(z.record(z.unknown())).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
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
const createSchema = z
  .object({ subscriptionId, resourceGroupName, networkProfileName, body: networkProfileBody, apiVersion })
  .strict();
const updateSchema = z
  .object({ subscriptionId, resourceGroupName, networkProfileName, body: tagsObject, apiVersion })
  .strict();
const deleteSchema = z.object({ subscriptionId, resourceGroupName, networkProfileName, apiVersion }).strict();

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
        "Gets all the network profiles in a subscription. Calls GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_ListAll",
      inputSchema: listAllSchema,
      handler: (input) =>
        run(listAllSchema, input, (parsed) =>
          client.networkProfilesListAll({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_profiles_list",
      description:
        "Gets all network profiles in a resource group. Calls GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, (parsed) =>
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
        "Gets the specified network profile in a specified resource group. Calls GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, (parsed) =>
          client.networkProfilesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            expand: parsed.expand,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_profiles_create_or_update",
      description:
        "Creates or updates a network profile. Calls PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, (parsed) =>
          client.networkProfilesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_profiles_update_tags",
      description:
        "Updates network profile tags. Calls PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, (parsed) =>
          client.networkProfilesUpdateTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_profiles_delete",
      description:
        "Deletes the specified network profile. Calls DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}",
      operationId: "NetworkProfiles_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.networkProfilesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true };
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
