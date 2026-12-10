import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
  type DeleteOperationResult,
  type Endpoint,
  type HeatMapModel,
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

const SERVER_NAME = "apisguru-apis-azure.com-trafficmanager-2018-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const RESOURCE_GROUP_PROFILES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_PATH = `${RESOURCE_GROUP_PROFILES_PATH}/{profileName}`;
const HEAT_MAP_PATH = `${PROFILE_PATH}/heatMaps/{heatMapType}`;
const ENDPOINT_PATH = `${PROFILE_PATH}/{endpointType}/{endpointName}`;

const NAME_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(NAME_PATTERN)
  .describe("Gets subscription credentials which uniquely identify Microsoft Azure subscription.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group containing the Traffic Manager resource.");

const profileNameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(NAME_PATTERN)
  .describe("The name of the Traffic Manager profile.");

const endpointTypeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(NAME_PATTERN)
  .describe("The type of the Traffic Manager endpoint, e.g. ExternalEndpoints, AzureEndpoints or NestedEndpoints.");

const endpointNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("The name of the Traffic Manager endpoint.");

const heatMapTypeSchema = z
  .enum(["default"])
  .describe("The type of HeatMap for the Traffic Manager profile.");

const geoPairSchema = z
  .array(z.number())
  .min(2)
  .max(2)
  .describe("A latitude,longitude pair describing one corner of the rectangular viewport.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2018-03-01).");

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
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
    profileName: profileNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const heatMapSchema = profileSchema
  .extend({
    heatMapType: heatMapTypeSchema,
    topLeft: geoPairSchema.optional(),
    botRight: geoPairSchema.optional(),
  })
  .strict();

const endpointSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    endpointType: endpointTypeSchema,
    endpointName: endpointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const customHeaderSchema = z
  .object({
    name: z.string().describe("Header name."),
    value: z.string().describe("Header value."),
  })
  .strict();

const statusRangeSchema = z
  .object({
    min: z.number().int().optional().describe("Min status code."),
    max: z.number().int().optional().describe("Max status code."),
  })
  .strict();

const dnsConfigSchema = z
  .object({
    relativeName: z.string().optional().describe("The relative DNS name provided by this profile."),
    ttl: z.number().int().optional().describe("The DNS Time-To-Live (TTL), in seconds."),
  })
  .strict();

const monitorConfigSchema = z
  .object({
    customHeaders: z.array(customHeaderSchema).optional(),
    expectedStatusCodeRanges: z.array(statusRangeSchema).optional(),
    intervalInSeconds: z.number().int().optional(),
    path: z.string().optional(),
    port: z.number().int().optional(),
    protocol: z.enum(["HTTP", "HTTPS", "TCP"]).optional(),
    timeoutInSeconds: z.number().int().optional(),
    toleratedNumberOfFailures: z.number().int().optional(),
  })
  .strict();

const endpointPropertiesSchema = z
  .object({
    customHeaders: z.array(customHeaderSchema).optional(),
    endpointLocation: z.string().optional(),
    endpointStatus: z.enum(["Enabled", "Disabled"]).optional(),
    geoMapping: z.array(z.string()).optional(),
    minChildEndpoints: z.number().int().optional(),
    priority: z.number().int().optional(),
    target: z.string().optional(),
    targetResourceId: z.string().optional(),
    weight: z.number().int().optional(),
  })
  .strict();

const endpointBodySchema = z
  .object({
    name: z.string().optional(),
    type: z.string().optional(),
    properties: endpointPropertiesSchema.optional(),
  })
  .strict();

const profilePropertiesSchema = z
  .object({
    dnsConfig: dnsConfigSchema.optional(),
    endpoints: z.array(endpointBodySchema).optional(),
    monitorConfig: monitorConfigSchema.optional(),
    profileStatus: z.enum(["Enabled", "Disabled"]).optional(),
    trafficRoutingMethod: z.enum(["Performance", "Priority", "Weighted", "Geographic"]).optional(),
    trafficViewEnrollmentStatus: z.enum(["Enabled", "Disabled"]).optional(),
  })
  .strict();

const profileBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("The Azure Region where the resource lives."),
    tags: z.record(z.string()).optional(),
    properties: profilePropertiesSchema.optional(),
  })
  .strict();

const profileWithBodySchema = profileSchema
  .extend({
    body: profileBodySchema,
  })
  .strict();

const endpointWithBodySchema = endpointSchema
  .extend({
    body: endpointBodySchema,
  })
  .strict();

const nameAvailabilityBodySchema = z
  .object({
    name: z.string().min(1).describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const nameAvailabilitySchema = z
  .object({
    body: nameAvailabilityBodySchema,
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

function profileParams(parsed: z.infer<typeof profileSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    profileName: parsed.profileName,
  };
}

function endpointParams(parsed: z.infer<typeof endpointSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
  endpointType: string;
  endpointName: string;
} {
  return {
    ...profileParams(parsed),
    endpointType: parsed.endpointType,
    endpointName: parsed.endpointName,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "profiles_check_name_availability",
      description:
        "Checks the availability of a Traffic Manager relative DNS name via POST /providers/Microsoft.Network/checkTrafficManagerNameAvailability.",
      method: "POST",
      path: "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(
          nameAvailabilitySchema,
          input,
          async (parsed): Promise<TrafficManagerNameAvailability> =>
            client.profilesCheckTrafficManagerRelativeDnsNameAvailability(
              parsed.body as CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
              { apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "geographic_hierarchies_get_default",
      description:
        "Gets the default Geographic Hierarchy used by the Geographic traffic routing method from /providers/Microsoft.Network/trafficManagerGeographicHierarchies/default.",
      method: "GET",
      path: "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      operationId: "GeographicHierarchies_GetDefault",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(
          noParamsSchema,
          input,
          async (parsed): Promise<TrafficManagerGeographicHierarchy> =>
            client.geographicHierarchiesGetDefault({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_list_by_subscription",
      description: "Lists all Traffic Manager profiles within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
      operationId: "Profiles_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ProfileListResult> =>
          client.profilesListBySubscription(
            { subscriptionId: parsed.subscriptionId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description: "Lists all Traffic Manager profiles within a resource group.",
      method: "GET",
      path: RESOURCE_GROUP_PROFILES_PATH,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ProfileListResult> =>
          client.profilesListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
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
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<DeleteOperationResult | undefined> =>
          client.profilesDelete(profileParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_get",
      description: "Gets a Traffic Manager profile with its DNS, monitor and endpoint configuration.",
      method: "GET",
      path: PROFILE_PATH,
      operationId: "Profiles_Get",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<Profile> =>
          client.profilesGet(profileParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_update",
      description: "Updates an existing Traffic Manager profile using a PATCH request.",
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "Profiles_Update",
      inputSchema: profileWithBodySchema,
      handler: (input) =>
        run(profileWithBodySchema, input, async (parsed): Promise<Profile> =>
          client.profilesUpdate(profileParams(parsed), parsed.body as Profile, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_create_or_update",
      description: "Creates or updates a Traffic Manager profile using a PUT request.",
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "Profiles_CreateOrUpdate",
      inputSchema: profileWithBodySchema,
      handler: (input) =>
        run(profileWithBodySchema, input, async (parsed): Promise<Profile> =>
          client.profilesCreateOrUpdate(profileParams(parsed), parsed.body as Profile, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "heat_map_get",
      description:
        "Gets the latest heatmap for a Traffic Manager profile, optionally bounded by a top-left/bottom-right viewport.",
      method: "GET",
      path: HEAT_MAP_PATH,
      operationId: "HeatMap_Get",
      inputSchema: heatMapSchema,
      handler: (input) =>
        run(heatMapSchema, input, async (parsed): Promise<HeatMapModel> =>
          client.heatMapGet(
            {
              ...profileParams(parsed),
              heatMapType: parsed.heatMapType,
              topLeft: parsed.topLeft,
              botRight: parsed.botRight,
            },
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
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<DeleteOperationResult | undefined> =>
          client.endpointsDelete(endpointParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "endpoints_get",
      description: "Gets a Traffic Manager endpoint by profile, endpoint type and endpoint name.",
      method: "GET",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Get",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsGet(endpointParams(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "endpoints_update",
      description: "Updates a Traffic Manager endpoint using a PATCH request.",
      method: "PATCH",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Update",
      inputSchema: endpointWithBodySchema,
      handler: (input) =>
        run(endpointWithBodySchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsUpdate(endpointParams(parsed), parsed.body as Endpoint, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_create_or_update",
      description: "Creates or updates a Traffic Manager endpoint using a PUT request.",
      method: "PUT",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_CreateOrUpdate",
      inputSchema: endpointWithBodySchema,
      handler: (input) =>
        run(endpointWithBodySchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsCreateOrUpdate(endpointParams(parsed), parsed.body as Endpoint, {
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
