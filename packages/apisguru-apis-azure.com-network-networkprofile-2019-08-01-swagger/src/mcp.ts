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

/** Semantic MCP server exposing every operation of the Azure Network Profile API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-networkprofile-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkProfiles";
const RESOURCE_GROUP_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkProfiles";
const PROFILE_BASE = `${RESOURCE_GROUP_BASE}/{networkProfileName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-08-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group");

const networkProfileNameSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the network profile");

const expandSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Expands referenced resources");

const provisioningStateSchema = z
  .enum(["Succeeded", "Updating", "Deleting", "Failed"])
  .optional()
  .describe("The current provisioning state");

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID") }).strict();

const ipConfigurationProfileSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        provisioningState: provisioningStateSchema,
        subnet: subResourceSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const containerNetworkInterfaceConfigurationSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        containerNetworkInterfaces: z.array(subResourceSchema).optional(),
        ipConfigurations: z.array(ipConfigurationProfileSchema).optional(),
        provisioningState: provisioningStateSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const containerNetworkInterfaceSchema = z
  .object({
    id: z.string().optional(),
    etag: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        container: subResourceSchema.optional(),
        containerNetworkInterfaceConfiguration: z
          .object({
            id: z.string().optional(),
            etag: z.string().optional(),
            name: z.string().optional(),
            type: z.string().optional(),
          })
          .strict()
          .optional(),
        ipConfigurations: z
          .array(
            z
              .object({
                etag: z.string().optional(),
                name: z.string().optional(),
                type: z.string().optional(),
                properties: z.object({ provisioningState: provisioningStateSchema }).strict().optional(),
              })
              .strict()
          )
          .optional(),
        provisioningState: provisioningStateSchema,
      })
      .strict()
      .optional(),
  })
  .strict();

const networkProfileSchema = z
  .object({
    etag: z.string().optional().describe("A unique read-only string that changes whenever the resource is updated"),
    id: z.string().optional().describe("Resource ID"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    type: z.string().optional().describe("Resource type"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    properties: z
      .object({
        containerNetworkInterfaceConfigurations: z.array(containerNetworkInterfaceConfigurationSchema).optional(),
        containerNetworkInterfaces: z.array(containerNetworkInterfaceSchema).optional(),
        provisioningState: provisioningStateSchema,
        resourceGuid: z.string().optional().describe("The resource GUID property of the network profile"),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsObjectSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const profileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkProfileName: networkProfileNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getProfileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkProfileName: networkProfileNameSchema,
    expand: expandSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createProfileSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkProfileName: networkProfileNameSchema,
    networkProfile: networkProfileSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateTagsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    networkProfileName: networkProfileNameSchema,
    parameters: tagsObjectSchema,
    apiVersion: apiVersionSchema,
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
      description: "Gets all the network profiles in a subscription.",
      method: "GET",
      path: SUBSCRIPTION_BASE,
      operationId: "NetworkProfiles_ListAll",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<NetworkProfileListResult> =>
          client.listAll({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_profiles_list",
      description: "Gets all network profiles in a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_BASE,
      operationId: "NetworkProfiles_List",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<NetworkProfileListResult> =>
          client.list(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "network_profiles_get",
      description: "Gets the specified network profile in a specified resource group.",
      method: "GET",
      path: PROFILE_BASE,
      operationId: "NetworkProfiles_Get",
      inputSchema: getProfileSchema,
      handler: (input) =>
        run(getProfileSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.get(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkProfileName: parsed.networkProfileName,
            },
            { apiVersion: parsed.apiVersion, expand: parsed.expand }
          )
        ),
    },
    {
      name: "network_profiles_create_or_update",
      description: "Creates or updates a network profile.",
      method: "PUT",
      path: PROFILE_BASE,
      operationId: "NetworkProfiles_CreateOrUpdate",
      inputSchema: createProfileSchema,
      handler: (input) =>
        run(createProfileSchema, input, async (parsed): Promise<NetworkProfile> =>
          client.createOrUpdate(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkProfileName: parsed.networkProfileName,
            },
            parsed.networkProfile,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "network_profiles_update_tags",
      description: "Updates network profile tags.",
      method: "PATCH",
      path: PROFILE_BASE,
      operationId: "NetworkProfiles_UpdateTags",
      inputSchema: updateTagsSchema,
      handler: (input) =>
        run(updateTagsSchema, input, async (parsed): Promise<NetworkProfile> => {
          const body: TagsObject = { tags: parsed.parameters.tags };
          return client.updateTags(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkProfileName: parsed.networkProfileName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "network_profiles_delete",
      description: "Deletes the specified network profile (long running operation).",
      method: "DELETE",
      path: PROFILE_BASE,
      operationId: "NetworkProfiles_Delete",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<null> => {
          await client.deleteNetworkProfile(
            {
              resourceGroupName: parsed.resourceGroupName,
              networkProfileName: parsed.networkProfileName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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
