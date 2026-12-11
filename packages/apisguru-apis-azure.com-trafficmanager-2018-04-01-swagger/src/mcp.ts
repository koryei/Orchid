import { z } from "zod";
import {
  TrafficManagerClient,
  ApiError,
  type CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
  type Endpoint,
  type HeatMapModel,
  type Profile,
  type ProfileListResult,
  type TrafficManagerGeographicHierarchy,
  type TrafficManagerNameAvailability,
  type UserMetricsModel,
} from "./client";
import type { DeleteOperationResult } from "./delete-result";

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

/** Semantic MCP server exposing every operation of the Azure Traffic Manager API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-trafficmanager-2018-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group containing the Traffic Manager resource.");
const profileNameSchema = z.string().min(1).describe("The name of the Traffic Manager profile.");
const endpointTypeSchema = z
  .string()
  .min(1)
  .describe("The type of the Traffic Manager endpoint (for example ExternalEndpoints).");
const endpointNameSchema = z.string().min(1).describe("The name of the Traffic Manager endpoint.");

const customHeaderSchema = z
  .object({
    name: z.string().optional().describe("Header name."),
    value: z.string().optional().describe("Header value."),
  })
  .strict();

const expectedStatusCodeRangeSchema = z
  .object({
    max: z.number().int().optional().describe("Max status code."),
    min: z.number().int().optional().describe("Min status code."),
  })
  .strict();

const dnsConfigSchema = z
  .object({
    fqdn: z.string().optional().describe("The fully-qualified domain name of the profile."),
    relativeName: z.string().optional().describe("The relative DNS name provided by the profile."),
    ttl: z.number().int().optional().describe("The DNS Time-To-Live (TTL), in seconds."),
  })
  .strict();

const monitorConfigSchema = z
  .object({
    customHeaders: z.array(customHeaderSchema).optional().describe("List of custom headers."),
    expectedStatusCodeRanges: z
      .array(expectedStatusCodeRangeSchema)
      .optional()
      .describe("List of expected status code ranges."),
    intervalInSeconds: z.number().int().optional().describe("The monitor interval in seconds."),
    path: z.string().optional().describe("The path used to probe for endpoint health."),
    port: z.number().int().optional().describe("The TCP port used to probe for endpoint health."),
    profileMonitorStatus: z.string().optional().describe("The profile-level monitoring status."),
    protocol: z.string().optional().describe("The protocol (HTTP, HTTPS or TCP) used to probe."),
    timeoutInSeconds: z.number().int().optional().describe("The monitor timeout in seconds."),
    toleratedNumberOfFailures: z
      .number()
      .int()
      .optional()
      .describe("Consecutive failures tolerated before marking an endpoint Degraded."),
  })
  .strict();

const endpointSubnetSchema = z
  .object({
    first: z.string().optional().describe("First address in the subnet."),
    last: z.string().optional().describe("Last address in the subnet."),
    scope: z.number().int().optional().describe("Block size (number of leading bits in the mask)."),
  })
  .strict();

const endpointPropertiesSchema = z
  .object({
    customHeaders: z.array(customHeaderSchema).optional().describe("List of custom headers."),
    endpointLocation: z.string().optional().describe("The location of the endpoint."),
    endpointMonitorStatus: z.string().optional().describe("The monitoring status of the endpoint."),
    endpointStatus: z.string().optional().describe("The status of the endpoint."),
    geoMapping: z.array(z.string()).optional().describe("Countries/regions mapped to this endpoint."),
    minChildEndpoints: z.number().int().optional().describe("Minimum available child endpoints."),
    priority: z.number().int().optional().describe("The priority of this endpoint."),
    subnets: z.array(endpointSubnetSchema).optional().describe("Subnets mapped to this endpoint."),
    target: z.string().optional().describe("The fully-qualified DNS name or IP address."),
    targetResourceId: z.string().optional().describe("The Azure Resource URI of the endpoint."),
    weight: z.number().int().optional().describe("The weight of this endpoint."),
  })
  .strict();

const endpointSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    properties: endpointPropertiesSchema.optional().describe("The endpoint properties."),
  })
  .strict();

const profilePropertiesSchema = z
  .object({
    dnsConfig: dnsConfigSchema.optional().describe("The DNS settings of the profile."),
    endpoints: z.array(endpointSchema).optional().describe("The list of endpoints in the profile."),
    maxReturn: z.number().int().optional().describe("Maximum endpoints returned for MultiValue."),
    monitorConfig: monitorConfigSchema.optional().describe("The endpoint monitoring settings."),
    profileStatus: z.string().optional().describe("The status of the profile."),
    trafficRoutingMethod: z.string().optional().describe("The traffic routing method."),
    trafficViewEnrollmentStatus: z
      .string()
      .optional()
      .describe("Whether Traffic View is 'Enabled' or 'Disabled'."),
  })
  .strict();

const profileSchema = z
  .object({
    id: z.string().optional().describe("Fully qualified resource Id."),
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
    location: z.string().optional().describe("The Azure Region where the resource lives."),
    tags: z.record(z.string()).optional().describe("Resource tags."),
    properties: profilePropertiesSchema.optional().describe("The profile properties."),
  })
  .strict();

const heatMapTypeSchema = z
  .enum(["default"])
  .describe("The type of HeatMap for the Traffic Manager profile.");

const pairSchema = z.array(z.number()).min(2).max(2).describe("A latitude,longitude pair.");

const noParamsSchema = z.object({}).strict();

const checkNameAvailabilitySchema = z
  .object({
    body: z
      .object({
        name: z.string().optional().describe("The name of the resource."),
        type: z.string().optional().describe("The type of the resource."),
      })
      .strict()
      .describe("The Traffic Manager name parameters."),
  })
  .strict();

const subscriptionSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
  })
  .strict();

const profileKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
  })
  .strict();

const profileBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    body: profileSchema.describe("The Traffic Manager profile parameters."),
  })
  .strict();

const heatMapSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    heatMapType: heatMapTypeSchema,
    topLeft: pairSchema.optional(),
    botRight: pairSchema.optional(),
  })
  .strict();

const endpointKeySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    endpointType: endpointTypeSchema,
    endpointName: endpointNameSchema,
  })
  .strict();

const endpointBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    profileName: profileNameSchema,
    endpointType: endpointTypeSchema,
    endpointName: endpointNameSchema,
    body: endpointSchema.describe("The Traffic Manager endpoint parameters."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TrafficManagerClient): readonly McpTool[] {
  return [
    {
      name: "profiles_check_name_availability",
      description: "Checks the availability of a Traffic Manager relative DNS name.",
      method: "POST",
      path: "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkNameAvailabilitySchema,
          input,
          async (parsed): Promise<TrafficManagerNameAvailability> =>
            client.checkTrafficManagerRelativeDnsNameAvailability(
              parsed.body as CheckTrafficManagerRelativeDnsNameAvailabilityParameters
            )
        ),
    },
    {
      name: "geographic_hierarchies_get_default",
      description: "Gets the default Geographic Hierarchy used by the Geographic routing method.",
      method: "GET",
      path: "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default",
      operationId: "GeographicHierarchies_GetDefault",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(
          noParamsSchema,
          input,
          async (): Promise<TrafficManagerGeographicHierarchy> => client.getDefaultGeographicHierarchy()
        ),
    },
    {
      name: "user_metrics_keys_delete",
      description: "Deletes a subscription-level key used for Real User Metrics collection.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      operationId: "TrafficManagerUserMetricsKeys_Delete",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<DeleteOperationResult | undefined> =>
            client.deleteUserMetricsKey(parsed.subscriptionId)
        ),
    },
    {
      name: "user_metrics_keys_get",
      description: "Gets the subscription-level key used for Real User Metrics collection.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      operationId: "TrafficManagerUserMetricsKeys_Get",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<UserMetricsModel> => client.getUserMetricsKey(parsed.subscriptionId)
        ),
    },
    {
      name: "user_metrics_keys_create_or_update",
      description: "Creates or updates a subscription-level key used for Real User Metrics collection.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficManagerUserMetricsKeys/default",
      operationId: "TrafficManagerUserMetricsKeys_CreateOrUpdate",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<UserMetricsModel> =>
            client.createOrUpdateUserMetricsKey(parsed.subscriptionId)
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
        run(
          subscriptionSchema,
          input,
          async (parsed): Promise<ProfileListResult> =>
            client.listProfilesBySubscription(parsed.subscriptionId)
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description: "Lists all Traffic Manager profiles within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(
          resourceGroupSchema,
          input,
          async (parsed): Promise<ProfileListResult> =>
            client.listProfilesByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
        ),
    },
    {
      name: "profiles_delete",
      description: "Deletes a Traffic Manager profile.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_Delete",
      inputSchema: profileKeySchema,
      handler: (input) =>
        run(
          profileKeySchema,
          input,
          async (parsed): Promise<DeleteOperationResult | undefined> =>
            client.deleteProfile(parsed.subscriptionId, parsed.resourceGroupName, parsed.profileName)
        ),
    },
    {
      name: "profiles_get",
      description: "Gets a Traffic Manager profile.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_Get",
      inputSchema: profileKeySchema,
      handler: (input) =>
        run(
          profileKeySchema,
          input,
          async (parsed): Promise<Profile> =>
            client.getProfile(parsed.subscriptionId, parsed.resourceGroupName, parsed.profileName)
        ),
    },
    {
      name: "profiles_update",
      description: "Updates a Traffic Manager profile.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_Update",
      inputSchema: profileBodySchema,
      handler: (input) =>
        run(
          profileBodySchema,
          input,
          async (parsed): Promise<Profile> =>
            client.updateProfile(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.profileName,
              parsed.body as Profile
            )
        ),
    },
    {
      name: "profiles_create_or_update",
      description: "Creates or updates a Traffic Manager profile.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_CreateOrUpdate",
      inputSchema: profileBodySchema,
      handler: (input) =>
        run(
          profileBodySchema,
          input,
          async (parsed): Promise<Profile> =>
            client.createOrUpdateProfile(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.profileName,
              parsed.body as Profile
            )
        ),
    },
    {
      name: "heat_map_get",
      description: "Gets the latest heatmap for a Traffic Manager profile.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/heatMaps/{heatMapType}",
      operationId: "HeatMap_Get",
      inputSchema: heatMapSchema,
      handler: (input) =>
        run(
          heatMapSchema,
          input,
          async (parsed): Promise<HeatMapModel> =>
            client.getHeatMap(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.profileName,
              parsed.heatMapType,
              { topLeft: parsed.topLeft, botRight: parsed.botRight }
            )
        ),
    },
    {
      name: "endpoints_delete",
      description: "Deletes a Traffic Manager endpoint.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_Delete",
      inputSchema: endpointKeySchema,
      handler: (input) =>
        run(
          endpointKeySchema,
          input,
          async (parsed): Promise<DeleteOperationResult | undefined> =>
            client.deleteEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.profileName,
              parsed.endpointType,
              parsed.endpointName
            )
        ),
    },
    {
      name: "endpoints_get",
      description: "Gets a Traffic Manager endpoint.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_Get",
      inputSchema: endpointKeySchema,
      handler: (input) =>
        run(
          endpointKeySchema,
          input,
          async (parsed): Promise<Endpoint> =>
            client.getEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.profileName,
              parsed.endpointType,
              parsed.endpointName
            )
        ),
    },
    {
      name: "endpoints_update",
      description: "Updates a Traffic Manager endpoint.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_Update",
      inputSchema: endpointBodySchema,
      handler: (input) =>
        run(
          endpointBodySchema,
          input,
          async (parsed): Promise<Endpoint> =>
            client.updateEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.profileName,
              parsed.endpointType,
              parsed.endpointName,
              parsed.body as Endpoint
            )
        ),
    },
    {
      name: "endpoints_create_or_update",
      description: "Creates or updates a Traffic Manager endpoint.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_CreateOrUpdate",
      inputSchema: endpointBodySchema,
      handler: (input) =>
        run(
          endpointBodySchema,
          input,
          async (parsed): Promise<Endpoint> =>
            client.createOrUpdateEndpoint(
              parsed.subscriptionId,
              parsed.resourceGroupName,
              parsed.profileName,
              parsed.endpointType,
              parsed.endpointName,
              parsed.body as Endpoint
            )
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TrafficManagerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TrafficManagerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TrafficManagerClient());

/** Limits applied to untrusted MCP tool input before Zod validation. */
export const MCP_INPUT_LIMITS = {
  maxDepth: 24,
  maxNodes: 10_000,
  maxStringLength: 64_000,
} as const;

const UNSAFE_INPUT_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Walk an untrusted value iteratively (no recursion, so a hostile nesting
 * depth cannot blow the stack) and report the first limit it violates.
 */
function inspectInput(value: unknown): string | null {
  let nodes = 0;
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MCP_INPUT_LIMITS.maxNodes) {
      return "Input rejected: too many nodes";
    }
    if (depth > MCP_INPUT_LIMITS.maxDepth) {
      return "Input rejected: nesting too deep";
    }
    if (typeof node === "string") {
      if (node.length > MCP_INPUT_LIMITS.maxStringLength) {
        return "Input rejected: string too long";
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (UNSAFE_INPUT_KEYS.has(key)) {
        return `Input rejected: unsafe key ${key}`;
      }
      stack.push({ node: record[key], depth: depth + 1 });
    }
  }
  return null;
}

const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

/** Strip bearer credentials from any text that may reach a log or a tool result. */
export function redactSecrets(message: string): string {
  return message.replace(BEARER_PATTERN, "Bearer [REDACTED]");
}

/**
 * Pre-validate untrusted MCP input.
 * @returns an error result when the input must be refused, otherwise `null`.
 */
export function guardToolInput(input: unknown): McpToolResult | null {
  const problem = inspectInput(input);
  if (problem === null) {
    return null;
  }
  return { content: [{ type: "text", text: problem }], isError: true };
}

function redactResult(result: McpToolResult): McpToolResult {
  return {
    content: result.content.map((entry) => ({ type: "text", text: redactSecrets(entry.text) })),
    isError: true,
  };
}

/** Build an MCP server whose tools pre-screen hostile input and redact secrets. */
export function createHardenedMcpServer(client: TrafficManagerClient): McpServer {
  const base = createMcpServer(client);
  const tools: readonly McpTool[] = base.tools.map((tool) => ({
    ...tool,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const rejected = guardToolInput(input);
      if (rejected !== null) {
        return rejected;
      }
      const result = await tool.handler(input);
      return result.isError === true ? redactResult(result) : result;
    },
  }));
  return {
    name: base.name,
    version: base.version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
