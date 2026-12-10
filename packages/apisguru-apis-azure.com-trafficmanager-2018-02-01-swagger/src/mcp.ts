import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
  type DeleteOperationResult,
  type Endpoint,
  type Profile,
  type ProfileListResult,
  type TrafficManagerGeographicHierarchy,
  type TrafficManagerNameAvailability,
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

/** Semantic MCP server exposing every operation of the Traffic Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-trafficmanager-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PROFILES = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles";
const RESOURCE_GROUP_PROFILES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_PATH = `${RESOURCE_GROUP_PROFILES}/{profileName}`;
const ENDPOINT_PATH = `${PROFILE_PATH}/{endpointType}/{endpointName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-02-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group containing the Traffic Manager resource");

const resourceNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[-\w.()% ]+$/)
  .describe("The name of the Traffic Manager resource");

const profileNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[-\w.()% ]+$/)
  .describe("The name of the Traffic Manager profile");

const endpointTypeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w.]+$/)
  .describe("The type of the Traffic Manager endpoint (e.g. ExternalEndpoints, AzureEndpoints, NestedEndpoints)");

const endpointNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[-\w.()% ]+$/)
  .describe("The name of the Traffic Manager endpoint");

const dnsConfigSchema = z
  .object({
    relativeName: z.string().min(1).optional().describe("The relative DNS name provided by this profile"),
    ttl: z.number().int().nonnegative().optional().describe("The DNS Time-To-Live (TTL), in seconds"),
  })
  .strict();

const monitorConfigSchema = z
  .object({
    intervalInSeconds: z.number().int().positive().optional(),
    path: z.string().optional(),
    port: z.number().int().min(0).max(65535).optional(),
    protocol: z.enum(["HTTP", "HTTPS", "TCP"]).optional(),
    timeoutInSeconds: z.number().int().positive().optional(),
    toleratedNumberOfFailures: z.number().int().nonnegative().optional(),
  })
  .strict();

const endpointPropertiesSchema = z
  .object({
    endpointLocation: z.string().min(1).optional(),
    endpointStatus: z.enum(["Enabled", "Disabled"]).optional(),
    geoMapping: z.array(z.string().min(1)).optional(),
    minChildEndpoints: z.number().int().nonnegative().optional(),
    priority: z.number().int().min(1).max(1000).optional(),
    target: z.string().min(1).optional(),
    targetResourceId: z.string().min(1).optional(),
    weight: z.number().int().min(1).max(1000).optional(),
  })
  .strict();

const endpointSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
    properties: endpointPropertiesSchema.optional(),
  })
  .strict();

const profilePropertiesSchema = z
  .object({
    dnsConfig: dnsConfigSchema.optional(),
    endpoints: z.array(endpointSchema).optional(),
    monitorConfig: monitorConfigSchema.optional(),
    profileStatus: z.enum(["Enabled", "Disabled"]).optional(),
    trafficRoutingMethod: z.enum(["Performance", "Priority", "Weighted", "Geographic"]).optional(),
    trafficViewEnrollmentStatus: z.enum(["Enabled", "Disabled"]).optional(),
  })
  .strict();

const profileSchema = z
  .object({
    id: z.string().min(1).optional(),
    name: z.string().min(1).optional(),
    type: z.string().min(1).optional(),
    location: z.string().min(1).optional(),
    tags: z.record(z.string()).optional(),
    properties: profilePropertiesSchema.optional(),
  })
  .strict();

const checkNameSchema = z
  .object({
    name: z.string().min(1).optional().describe("The relative DNS name to check"),
    type: z.string().min(1).optional().describe("The resource type, e.g. Microsoft.Network/trafficManagerProfiles"),
    apiVersion: apiVersionSchema,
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

const profileInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const profileBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    profile: profileSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    endpointType: endpointTypeSchema,
    endpointName: endpointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const endpointBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    endpointType: endpointTypeSchema,
    endpointName: endpointNameSchema,
    endpoint: endpointSchema,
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
      name: "profiles_check_traffic_manager_relative_dns_name_availability",
      description: "Checks the availability of a Traffic Manager Relative DNS name.",
      method: "POST",
      path: "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<TrafficManagerNameAvailability> => {
          const body: CheckTrafficManagerRelativeDnsNameAvailabilityParameters = {
            name: parsed.name,
            type: parsed.type,
          };
          return client.checkTrafficManagerRelativeDnsNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "geographic_hierarchies_get_default",
      description: "Gets the default Geographic Hierarchy used by the Geographic traffic routing method.",
      method: "GET",
      path: "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      operationId: "GeographicHierarchies_GetDefault",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ apiVersion: apiVersionSchema }).strict(),
          input,
          async (parsed): Promise<TrafficManagerGeographicHierarchy> =>
            client.getGeographicHierarchyDefault({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_list_by_subscription",
      description: "Lists all Traffic Manager profiles within a subscription.",
      method: "GET",
      path: SUBSCRIPTION_PROFILES,
      operationId: "Profiles_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<ProfileListResult> =>
          client.listProfilesBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description: "Lists all Traffic Manager profiles within a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_PROFILES,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<ProfileListResult> =>
          client.listProfilesByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_get",
      description: "Gets a Traffic Manager profile.",
      method: "GET",
      path: PROFILE_PATH,
      operationId: "Profiles_Get",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<Profile> =>
          client.getProfile(
            { resourceGroupName: parsed.resourceGroupName, profileName: parsed.profileName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "profiles_create_or_update",
      description: "Create or update a Traffic Manager profile.",
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "Profiles_CreateOrUpdate",
      inputSchema: profileBodySchema,
      handler: (input) =>
        run(profileBodySchema, input, async (parsed): Promise<Profile> =>
          client.createOrUpdateProfile(
            { resourceGroupName: parsed.resourceGroupName, profileName: parsed.profileName },
            parsed.profile,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "profiles_update",
      description: "Update a Traffic Manager profile.",
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "Profiles_Update",
      inputSchema: profileBodySchema,
      handler: (input) =>
        run(profileBodySchema, input, async (parsed): Promise<Profile> =>
          client.updateProfile(
            { resourceGroupName: parsed.resourceGroupName, profileName: parsed.profileName },
            parsed.profile,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "profiles_delete",
      description: "Deletes a Traffic Manager profile.",
      method: "DELETE",
      path: PROFILE_PATH,
      operationId: "Profiles_Delete",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<DeleteOperationResult | undefined> =>
          client.deleteProfile(
            { resourceGroupName: parsed.resourceGroupName, profileName: parsed.profileName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "endpoints_get",
      description: "Gets a Traffic Manager endpoint.",
      method: "GET",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Get",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<Endpoint> =>
          client.getEndpoint(
            {
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              endpointType: parsed.endpointType,
              endpointName: parsed.endpointName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "endpoints_create_or_update",
      description: "Create or update a Traffic Manager endpoint.",
      method: "PUT",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_CreateOrUpdate",
      inputSchema: endpointBodySchema,
      handler: (input) =>
        run(endpointBodySchema, input, async (parsed): Promise<Endpoint> =>
          client.createOrUpdateEndpoint(
            {
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              endpointType: parsed.endpointType,
              endpointName: parsed.endpointName,
            },
            parsed.endpoint,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "endpoints_update",
      description: "Update a Traffic Manager endpoint.",
      method: "PATCH",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Update",
      inputSchema: endpointBodySchema,
      handler: (input) =>
        run(endpointBodySchema, input, async (parsed): Promise<Endpoint> =>
          client.updateEndpoint(
            {
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              endpointType: parsed.endpointType,
              endpointName: parsed.endpointName,
            },
            parsed.endpoint,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "endpoints_delete",
      description: "Deletes a Traffic Manager endpoint.",
      method: "DELETE",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Delete",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<DeleteOperationResult | undefined> =>
          client.deleteEndpoint(
            {
              resourceGroupName: parsed.resourceGroupName,
              profileName: parsed.profileName,
              endpointType: parsed.endpointType,
              endpointName: parsed.endpointName,
            },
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
