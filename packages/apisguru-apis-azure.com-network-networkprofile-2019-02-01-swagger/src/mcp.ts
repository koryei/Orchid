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

/** Semantic MCP server exposing every operation of the network profile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2019-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles";
const RESOURCE_GROUP_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const PROFILE_PATH = `${RESOURCE_GROUP_PATH}/{networkProfileName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group");

const networkProfileNameSchema = z.string().min(1).describe("The name of the network profile");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-02-01");

const tagsSchema = z
  .record(z.string())
  .optional()
  .describe("Resource tags as a string-to-string map");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .strict();

const containerNetworkInterfaceIpConfigurationSchema = z
  .object({
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({ provisioningState: z.string().optional() })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict();

const containerNetworkInterfaceSchema = z
  .object({
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        container: subResourceSchema.optional(),
        containerNetworkInterfaceConfiguration: subResourceSchema.optional(),
        ipConfigurations: z.array(containerNetworkInterfaceIpConfigurationSchema).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict();

const ipConfigurationProfileSchema = z
  .object({
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({ provisioningState: z.string().optional(), subnet: subResourceSchema.optional() })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict();

const containerNetworkInterfaceConfigurationSchema = z
  .object({
    etag: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        containerNetworkInterfaces: z.array(subResourceSchema).optional(),
        ipConfigurations: z.array(ipConfigurationProfileSchema).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict();

const networkProfileSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: tagsSchema,
    type: z.string().optional().describe("Resource type"),
    properties: z
      .object({
        containerNetworkInterfaceConfigurations: z
          .array(containerNetworkInterfaceConfigurationSchema)
          .optional(),
        containerNetworkInterfaces: z.array(containerNetworkInterfaceSchema).optional(),
        provisioningState: z.string().optional(),
        resourceGuid: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({ tags: tagsSchema })
  .strict()
  .describe("Tags object for patch operations");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const profileScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  networkProfileName: networkProfileNameSchema,
  apiVersion: apiVersionSchema,
};

const getSchema = z
  .object({
    ...profileScopeShape,
    expand: z.string().optional().describe("Expands referenced resources"),
  })
  .strict();

const createOrUpdateSchema = z
  .object({ ...profileScopeShape, body: networkProfileSchema })
  .strict();

const updateTagsSchema = z.object({ ...profileScopeShape, body: tagsObjectSchema }).strict();

const deleteSchema = z.object({ ...profileScopeShape }).strict();

type SubscriptionScopeInput = z.infer<typeof subscriptionScopeSchema>;
type ResourceGroupScopeInput = z.infer<typeof resourceGroupScopeSchema>;
type GetInput = z.infer<typeof getSchema>;
type CreateOrUpdateInput = z.infer<typeof createOrUpdateSchema>;
type UpdateTagsInput = z.infer<typeof updateTagsSchema>;
type DeleteInput = z.infer<typeof deleteSchema>;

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
      name: "network_profiles_list_all",
      description: `Gets all the network profiles in a subscription from GET ${SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_PATH,
      operationId: "NetworkProfiles_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed: SubscriptionScopeInput): Promise<NetworkProfileListResult> =>
            client.listAllNetworkProfiles({ ...parsed })
        ),
    },
    {
      name: "network_profiles_list",
      description: `Gets all network profiles in a resource group from GET ${RESOURCE_GROUP_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_PATH,
      operationId: "NetworkProfiles_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed: ResourceGroupScopeInput): Promise<NetworkProfileListResult> =>
            client.listNetworkProfiles({ ...parsed })
        ),
    },
    {
      name: "network_profiles_get",
      description: `Gets the specified network profile in a specified resource group from GET ${PROFILE_PATH}.`,
      method: "GET",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed: GetInput): Promise<NetworkProfile> =>
          client.getNetworkProfile({ ...parsed })
        ),
    },
    {
      name: "network_profiles_create_or_update",
      description: `Creates or updates a network profile with PUT ${PROFILE_PATH}.`,
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(
          createOrUpdateSchema,
          input,
          async (parsed: CreateOrUpdateInput): Promise<NetworkProfile> =>
            client.createOrUpdateNetworkProfile({ ...parsed })
        ),
    },
    {
      name: "network_profiles_update_tags",
      description: `Updates network profile tags with PATCH ${PROFILE_PATH}.`,
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed: UpdateTagsInput): Promise<NetworkProfile> =>
          client.updateNetworkProfileTags({ ...parsed })
        ),
    },
    {
      name: "network_profiles_delete",
      description: `Deletes the specified network profile with DELETE ${PROFILE_PATH}.`,
      method: "DELETE",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(
          deleteSchema,
          input,
          async (parsed: DeleteInput): Promise<NetworkProfile | undefined> =>
            client.deleteNetworkProfile({ ...parsed })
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
