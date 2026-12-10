import { z } from "zod";
import {
  ApiError,
  NetworkProfileClient,
  type Container,
  type ContainerNetworkInterface,
  type ContainerNetworkInterfaceConfiguration,
  type ContainerNetworkInterfaceConfigurationPropertiesFormat,
  type ContainerNetworkInterfaceIpConfiguration,
  type ContainerNetworkInterfaceIpConfigurationPropertiesFormat,
  type ContainerNetworkInterfacePropertiesFormat,
  type IpConfigurationProfile,
  type IpConfigurationProfilePropertiesFormat,
  type NetworkProfile,
  type NetworkProfileListResult,
  type NetworkProfilePropertiesFormat,
  type SubResource,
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

/** Semantic MCP server exposing every operation of the network profile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2018-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const networkProfileNameSchema = z.string().min(1).describe("The name of the network profile.");
const expandSchema = z.string().optional().describe("Expands referenced resources.");

const tagsObjectSchema: z.ZodType<TagsObject> = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags."),
  })
  .strict();

const subResourceSchema: z.ZodType<SubResource> = z
  .object({
    id: z.string().optional().describe("Resource ID."),
  })
  .strict();

const containerSchema: z.ZodType<Container> = subResourceSchema;

const ipConfigurationProfilePropertiesSchema: z.ZodType<IpConfigurationProfilePropertiesFormat> = z
  .object({
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    subnet: subResourceSchema.optional().describe("The subnet of the ip configuration profile."),
  })
  .strict();

const ipConfigurationProfileSchema: z.ZodType<IpConfigurationProfile> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    properties: ipConfigurationProfilePropertiesSchema.optional(),
    type: z.string().optional().describe("Sub Resource type."),
  })
  .strict();

const containerNetworkInterfaceConfigurationPropertiesSchema: z.ZodType<ContainerNetworkInterfaceConfigurationPropertiesFormat> =
  z
    .object({
      containerNetworkInterfaces: z
        .array(subResourceSchema)
        .optional()
        .describe("A list of container network interfaces created from this configuration."),
      ipConfigurations: z
        .array(ipConfigurationProfileSchema)
        .optional()
        .describe("A list of ip configurations of the container network interface configuration."),
      provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    })
    .strict();

const containerNetworkInterfaceConfigurationSchema: z.ZodType<ContainerNetworkInterfaceConfiguration> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    properties: containerNetworkInterfaceConfigurationPropertiesSchema.optional(),
    type: z.string().optional().describe("Sub Resource type."),
  })
  .strict();

const containerNetworkInterfaceIpConfigurationPropertiesSchema: z.ZodType<ContainerNetworkInterfaceIpConfigurationPropertiesFormat> =
  z
    .object({
      provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    })
    .strict();

const containerNetworkInterfaceIpConfigurationSchema: z.ZodType<ContainerNetworkInterfaceIpConfiguration> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    name: z.string().optional().describe("The name of the resource."),
    properties: containerNetworkInterfaceIpConfigurationPropertiesSchema.optional(),
    type: z.string().optional().describe("Sub Resource type."),
  })
  .strict();

const containerNetworkInterfacePropertiesSchema: z.ZodType<ContainerNetworkInterfacePropertiesFormat> = z
  .object({
    container: containerSchema.optional(),
    containerNetworkInterfaceConfiguration: containerNetworkInterfaceConfigurationSchema.optional(),
    ipConfigurations: z
      .array(containerNetworkInterfaceIpConfigurationSchema)
      .optional()
      .describe("Reference to the ip configuration on this container nic."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
  })
  .strict();

const containerNetworkInterfaceSchema: z.ZodType<ContainerNetworkInterface> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    name: z.string().optional().describe("The name of the resource."),
    properties: containerNetworkInterfacePropertiesSchema.optional(),
    type: z.string().optional().describe("Sub Resource type."),
  })
  .strict();

const networkProfilePropertiesSchema: z.ZodType<NetworkProfilePropertiesFormat> = z
  .object({
    containerNetworkInterfaceConfigurations: z
      .array(containerNetworkInterfaceConfigurationSchema)
      .optional()
      .describe("List of child container network interface configurations."),
    containerNetworkInterfaces: z
      .array(containerNetworkInterfaceSchema)
      .optional()
      .describe("List of child container network interfaces."),
    provisioningState: z.string().optional().describe("The provisioning state of the resource."),
    resourceGuid: z.string().optional().describe("The resource GUID property of the network interface resource."),
  })
  .strict();

const networkProfileSchema: z.ZodType<NetworkProfile> = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated."),
    id: z.string().optional().describe("Resource ID."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    properties: networkProfilePropertiesSchema.optional().describe("Network profile properties."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const subscriptionScopeSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, resourceGroupName: resourceGroupNameSchema })
  .strict();

const profileKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkProfileName: networkProfileNameSchema,
  })
  .strict();

const profileGetSchema = profileKeySchema.extend({ expand: expandSchema }).strict();

const profileUpdateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkProfileName: networkProfileNameSchema,
    body: tagsObjectSchema.describe("Parameters supplied to update network profile tags."),
  })
  .strict();

const profileCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkProfileName: networkProfileNameSchema,
    body: networkProfileSchema.describe("Parameters supplied to the create or update network profile operation."),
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
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

const PROFILE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles/{networkProfileName}";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: NetworkProfileClient): readonly McpTool[] {
  return [
    {
      name: "network_profiles_list_all",
      description: "Gets all the network profiles in a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_ListAll",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(
          subscriptionScopeSchema,
          input,
          async (parsed): Promise<NetworkProfileListResult> =>
            client.listNetworkProfilesAll(parsed.subscriptionId)
        ),
    },
    {
      name: "network_profiles_list",
      description: "Gets all network profiles in a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles",
      operationId: "NetworkProfiles_List",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(
          resourceGroupScopeSchema,
          input,
          async (parsed): Promise<NetworkProfileListResult> =>
            client.listNetworkProfiles(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "network_profiles_delete",
      description: "Deletes the specified network profile.",
      method: "DELETE",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_Delete",
      inputSchema: profileKeySchema,
      handler: (input) =>
        run(profileKeySchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkProfile(
            parsed.subscriptionId,
            parsed.resourceGroupName,
            parsed.networkProfileName
          );
          return null;
        }),
    },
    {
      name: "network_profiles_get",
      description: "Gets the specified network profile in a specified resource group.",
      method: "GET",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_Get",
      inputSchema: profileGetSchema,
      handler: (input) =>
        run(
          profileGetSchema,
          input,
          async (parsed): Promise<NetworkProfile> =>
            client.getNetworkProfile(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkProfileName,
              { expand: parsed.expand }
            )
        ),
    },
    {
      name: "network_profiles_update_tags",
      description: "Updates network profile tags.",
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: profileUpdateTagsSchema,
      handler: (input) =>
        run(
          profileUpdateTagsSchema,
          input,
          async (parsed): Promise<NetworkProfile> =>
            client.updateNetworkProfileTags(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkProfileName,
              parsed.body
            )
        ),
    },
    {
      name: "network_profiles_create_or_update",
      description: "Creates or updates a network profile.",
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: profileCreateSchema,
      handler: (input) =>
        run(
          profileCreateSchema,
          input,
          async (parsed): Promise<NetworkProfile> =>
            client.createOrUpdateNetworkProfile(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.networkProfileName,
              parsed.body
            )
        ),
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
