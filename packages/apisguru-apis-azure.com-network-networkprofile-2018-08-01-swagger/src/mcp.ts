import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type ContainerNetworkInterface,
  type ContainerNetworkInterfaceConfiguration,
  type ContainerNetworkInterfaceConfigurationPropertiesFormat,
  type ContainerNetworkInterfaceIpConfiguration,
  type ContainerNetworkInterfaceIpConfigurationPropertiesFormat,
  type ContainerNetworkInterfacePropertiesFormat,
  type IPConfigurationProfile,
  type IPConfigurationProfilePropertiesFormat,
  type NetworkProfile,
  type NetworkProfileListResult,
  type NetworkProfilePropertiesFormat,
  type SubResource,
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

/** Zod schema validating input into `T` (input side stays `unknown`). */
type SchemaOf<T> = z.ZodType<T, z.ZodTypeDef, unknown>;

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2018-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionField = z.string().min(1).optional().describe("Client API version, defaults to 2018-08-01");
const pathFields = {
  subscriptionId: z.string().min(1).describe("The Azure subscription credentials identifier"),
  resourceGroupName: z.string().min(1).describe("The name of the resource group"),
  networkProfileName: z.string().min(1).describe("The name of the network profile"),
  apiVersion: apiVersionField,
};

const subscriptionSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription credentials identifier"),
    apiVersion: apiVersionField,
  })
  .strict();

const groupSchema = z
  .object({
    subscriptionId: z.string().min(1).describe("The Azure subscription credentials identifier"),
    resourceGroupName: z.string().min(1).describe("The name of the resource group"),
    apiVersion: apiVersionField,
  })
  .strict();

const profileSchema = z.object(pathFields).strict();

const tagsSchema = z.record(z.string()).describe("Resource tags");

const subResourceSchema: SchemaOf<SubResource> = z.object({
  id: z.string().optional().describe("Resource ID"),
});

const ipConfigurationProfilePropertiesSchema: SchemaOf<IPConfigurationProfilePropertiesFormat> = z.object({
  provisioningState: z.string().optional().describe("The provisioning state of the resource"),
  subnet: subResourceSchema.optional().describe("The reference of the subnet resource"),
});

const ipConfigurationProfileSchema: SchemaOf<IPConfigurationProfile> = z.object({
  id: z.string().optional(),
  etag: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: ipConfigurationProfilePropertiesSchema.optional(),
});

const cniIpConfigurationPropertiesSchema: SchemaOf<ContainerNetworkInterfaceIpConfigurationPropertiesFormat> =
  z.object({
    provisioningState: z.string().optional().describe("The provisioning state of the resource"),
  });

const cniIpConfigurationSchema: SchemaOf<ContainerNetworkInterfaceIpConfiguration> = z.object({
  id: z.string().optional(),
  etag: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: cniIpConfigurationPropertiesSchema.optional(),
});

const cniSchema: SchemaOf<ContainerNetworkInterface> = z.lazy((): SchemaOf<ContainerNetworkInterface> =>
  z.object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: cniPropertiesSchema.optional(),
  })
);

const cniConfigurationPropertiesSchema: SchemaOf<ContainerNetworkInterfaceConfigurationPropertiesFormat> =
  z.object({
    containerNetworkInterfaces: z.array(cniSchema).optional(),
    ipConfigurations: z.array(ipConfigurationProfileSchema).optional(),
    provisioningState: z.string().optional(),
  });

const cniConfigurationSchema: SchemaOf<ContainerNetworkInterfaceConfiguration> = z.object({
  id: z.string().optional(),
  etag: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  properties: cniConfigurationPropertiesSchema.optional(),
});

const cniPropertiesSchema: SchemaOf<ContainerNetworkInterfacePropertiesFormat> = z.object({
  container: subResourceSchema.optional(),
  containerNetworkInterfaceConfiguration: cniConfigurationSchema.optional(),
  ipConfigurations: z.array(cniIpConfigurationSchema).optional(),
  provisioningState: z.string().optional(),
});

const networkProfilePropertiesSchema: SchemaOf<NetworkProfilePropertiesFormat> = z.object({
  containerNetworkInterfaceConfigurations: z.array(cniConfigurationSchema).optional(),
  containerNetworkInterfaces: z.array(cniSchema).optional(),
  provisioningState: z.string().optional(),
  resourceGuid: z.string().optional(),
});

const networkProfileBodySchema: SchemaOf<NetworkProfile> = z.object({
  id: z.string().optional().describe("Resource ID"),
  location: z.string().optional().describe("Resource location"),
  name: z.string().optional().describe("Resource name"),
  tags: tagsSchema.optional(),
  type: z.string().optional().describe("Resource type"),
  etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
  properties: networkProfilePropertiesSchema.optional(),
});

const getProfileSchema = z
  .object({ ...pathFields, expand: z.string().min(1).optional().describe("Expands referenced resources") })
  .strict();

const putProfileSchema = z.object({ ...pathFields, body: networkProfileBodySchema }).strict();

const patchProfileSchema = z
  .object({
    ...pathFields,
    body: z.object({ tags: tagsSchema.optional() }).describe("Tags object for patch operations"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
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

function endpoint(operationId: string): { method: string; path: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listAll = endpoint("NetworkProfiles_ListAll");
  const list = endpoint("NetworkProfiles_List");
  const remove = endpoint("NetworkProfiles_Delete");
  const get = endpoint("NetworkProfiles_Get");
  const patch = endpoint("NetworkProfiles_UpdateTags");
  const put = endpoint("NetworkProfiles_CreateOrUpdate");

  return [
    {
      name: "network_profiles_list_all",
      description:
        "Gets all the network profiles in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles).",
      method: listAll.method,
      path: listAll.path,
      operationId: "NetworkProfiles_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<NetworkProfileListResult> =>
          client.listAllNetworkProfiles({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_profiles_list",
      description:
        "Gets all network profiles in a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles).",
      method: list.method,
      path: list.path,
      operationId: "NetworkProfiles_List",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<NetworkProfileListResult> =>
          client.listNetworkProfiles({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "network_profiles_delete",
      description: "Deletes the specified network profile (long-running operation).",
      method: remove.method,
      path: remove.path,
      operationId: "NetworkProfiles_Delete",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkProfile(parsed);
          return null;
        }),
    },
    {
      name: "network_profiles_get",
      description: "Gets the specified network profile in a specified resource group.",
      method: get.method,
      path: get.path,
      operationId: "NetworkProfiles_Get",
      inputSchema: getProfileSchema,
      handler: (input) =>
        run(getProfileSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.getNetworkProfile(parsed)
        ),
    },
    {
      name: "network_profiles_update_tags",
      description: "Updates network profile tags.",
      method: patch.method,
      path: patch.path,
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: patchProfileSchema,
      handler: (input) =>
        run(patchProfileSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.updateNetworkProfileTags({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            apiVersion: parsed.apiVersion,
            body: { tags: parsed.body.tags },
          })
        ),
    },
    {
      name: "network_profiles_create_or_update",
      description: "Creates or updates a network profile.",
      method: put.method,
      path: put.path,
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: putProfileSchema,
      handler: (input) =>
        run(putProfileSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.createOrUpdateNetworkProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            networkProfileName: parsed.networkProfileName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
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
