import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckTrafficManagerRelativeDnsNameAvailabilityParameters,
  type ClientOptions,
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

const SERVER_NAME = "apisguru-apis-azure.com-trafficmanager-2017-03-01-swagger";
const SERVER_VERSION = "2017-03-01";

const NAME_AVAILABILITY_PATH =
  "/providers/Microsoft.Network/checkTrafficManagerNameAvailability";
const GEOGRAPHIC_HIERARCHY_PATH =
  "/providers/Microsoft.Network/trafficManagerGeographicHierarchies/default";
const SUBSCRIPTION_PROFILES_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles";
const PROFILE_PATH = `${PROFILES_PATH}/{profileName}`;
const ENDPOINT_PATH = `${PROFILE_PATH}/{endpointType}/{endpointName}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify Microsoft Azure subscription");
const resourceGroupName = z.string().min(1).describe("The name of the resource group");
const profileName = z.string().min(1).describe("The name of the Traffic Manager profile");
const endpointType = z
  .string()
  .min(1)
  .describe("The type of the Traffic Manager endpoint (AzureEndpoints, ExternalEndpoints, NestedEndpoints)");
const endpointName = z.string().min(1).describe("The name of the Traffic Manager endpoint");

const resourceSchema = z
  .object({
    id: z.string().optional().describe("Resource Id"),
    location: z.string().optional().describe("Resource location"),
    name: z.string().optional().describe("Resource name"),
    tags: z.record(z.string()).optional().describe("Resource tags"),
    type: z.string().optional().describe("Resource type"),
  })
  .strict();

const dnsConfigSchema = z
  .object({
    fqdn: z.string().optional().describe("The fully-qualified domain name (FQDN) of the profile"),
    relativeName: z.string().optional().describe("The relative DNS name provided by this profile"),
    ttl: z.number().int().optional().describe("The DNS Time-To-Live (TTL), in seconds"),
  })
  .strict();

const monitorConfigSchema = z
  .object({
    path: z.string().optional().describe("The path relative to the endpoint domain name"),
    port: z.number().int().optional().describe("The TCP port used to probe for endpoint health"),
    profileMonitorStatus: z.string().optional().describe("The profile-level monitoring status"),
    protocol: z.string().optional().describe("The protocol (HTTP or HTTPS) used to probe"),
  })
  .strict();

const endpointPropertiesSchema = z
  .object({
    endpointLocation: z.string().optional().describe("The location of the endpoint"),
    endpointMonitorStatus: z.string().optional().describe("The monitoring status of the endpoint"),
    endpointStatus: z.string().optional().describe("Enabled or Disabled"),
    geoMapping: z.array(z.string()).optional().describe("Countries/regions mapped to this endpoint"),
    minChildEndpoints: z.number().int().optional().describe("Minimum available child endpoints"),
    priority: z.number().int().optional().describe("Priority from 1 to 1000"),
    target: z.string().optional().describe("The fully-qualified DNS name of the endpoint"),
    targetResourceId: z.string().optional().describe("The Azure Resource URI of the endpoint"),
    weight: z.number().int().optional().describe("Weight from 1 to 1000"),
  })
  .strict();

const endpointSchema = z
  .object({
    id: z.string().optional().describe("The ID of the Traffic Manager endpoint"),
    name: z.string().optional().describe("The name of the Traffic Manager endpoint"),
    properties: endpointPropertiesSchema.optional().describe("The endpoint properties"),
    type: z.string().optional().describe("The endpoint type of the Traffic Manager endpoint"),
  })
  .strict();

const profileSchema = resourceSchema
  .extend({
    properties: z
      .object({
        dnsConfig: dnsConfigSchema.optional(),
        endpoints: z.array(endpointSchema).optional().describe("The list of endpoints"),
        monitorConfig: monitorConfigSchema.optional(),
        profileStatus: z.string().optional().describe("Enabled or Disabled"),
        trafficRoutingMethod: z
          .string()
          .optional()
          .describe("Performance, Weighted, Priority or Geographic"),
      })
      .strict()
      .optional()
      .describe("The Traffic Manager profile properties"),
  })
  .strict();

const subscriptionFields = { subscriptionId };
const resourceGroupFields = { ...subscriptionFields, resourceGroupName };
const profileFields = { ...resourceGroupFields, profileName };
const endpointFields = { ...profileFields, endpointType, endpointName };

const nameAvailabilitySchema = z
  .object({
    name: z.string().optional().describe("The name of the resource"),
    type: z.string().optional().describe("The type of the resource"),
  })
  .strict();

const geographicHierarchySchema = z.object({}).strict();

const subscriptionProfilesSchema = z.object({ ...subscriptionFields }).strict();

const resourceGroupProfilesSchema = z.object({ ...resourceGroupFields }).strict();

const profileSchemaParams = z.object({ ...profileFields }).strict();

const profileWriteSchema = z.object({ ...profileFields, body: profileSchema }).strict();

const endpointSchemaParams = z.object({ ...endpointFields }).strict();

const endpointWriteSchema = z.object({ ...endpointFields, body: endpointSchema }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "profiles_check_traffic_manager_relative_dns_name_availability",
      description:
        "Checks the availability of a Traffic Manager Relative DNS name before creating a profile.",
      method: "POST",
      path: NAME_AVAILABILITY_PATH,
      operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(
          nameAvailabilitySchema,
          input,
          async (
            parsed
          ): Promise<TrafficManagerNameAvailability> =>
            client.profilesCheckTrafficManagerRelativeDnsNameAvailability(
              parsed as CheckTrafficManagerRelativeDnsNameAvailabilityParameters
            )
        ),
    },
    {
      name: "geographic_hierarchies_get_default",
      description:
        "Gets the default Geographic Hierarchy used by the Geographic traffic routing method.",
      method: "GET",
      path: GEOGRAPHIC_HIERARCHY_PATH,
      operationId: "GeographicHierarchies_GetDefault",
      inputSchema: geographicHierarchySchema,
      handler: (input) =>
        run(
          geographicHierarchySchema,
          input,
          async (): Promise<TrafficManagerGeographicHierarchy> =>
            client.geographicHierarchiesGetDefault()
        ),
    },
    {
      name: "profiles_list_all",
      description: "Lists all Traffic Manager profiles within a subscription.",
      method: "GET",
      path: SUBSCRIPTION_PROFILES_PATH,
      operationId: "Profiles_ListAll",
      inputSchema: subscriptionProfilesSchema,
      handler: (input) =>
        run(
          subscriptionProfilesSchema,
          input,
          async (parsed): Promise<ProfileListResult> => client.profilesListAll(parsed)
        ),
    },
    {
      name: "profiles_list_all_in_resource_group",
      description: "Lists all Traffic Manager profiles within a resource group.",
      method: "GET",
      path: PROFILES_PATH,
      operationId: "Profiles_ListAllInResourceGroup",
      inputSchema: resourceGroupProfilesSchema,
      handler: (input) =>
        run(
          resourceGroupProfilesSchema,
          input,
          async (parsed): Promise<ProfileListResult> =>
            client.profilesListAllInResourceGroup(parsed)
        ),
    },
    {
      name: "profiles_delete",
      description: "Deletes a Traffic Manager profile.",
      method: "DELETE",
      path: PROFILE_PATH,
      operationId: "Profiles_Delete",
      inputSchema: profileSchemaParams,
      handler: (input) =>
        run(
          profileSchemaParams,
          input,
          async (parsed): Promise<DeleteOperationResult | string> => {
            const result = await client.profilesDelete(parsed);
            return result ?? "deleted";
          }
        ),
    },
    {
      name: "profiles_get",
      description: "Gets a Traffic Manager profile.",
      method: "GET",
      path: PROFILE_PATH,
      operationId: "Profiles_Get",
      inputSchema: profileSchemaParams,
      handler: (input) =>
        run(
          profileSchemaParams,
          input,
          async (parsed): Promise<Profile> => client.profilesGet(parsed)
        ),
    },
    {
      name: "profiles_update",
      description: "Updates a Traffic Manager profile.",
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "Profiles_Update",
      inputSchema: profileWriteSchema,
      handler: (input) =>
        run(
          profileWriteSchema,
          input,
          async (parsed): Promise<Profile> => client.profilesUpdate(parsed)
        ),
    },
    {
      name: "profiles_create_or_update",
      description: "Creates or updates a Traffic Manager profile.",
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "Profiles_CreateOrUpdate",
      inputSchema: profileWriteSchema,
      handler: (input) =>
        run(
          profileWriteSchema,
          input,
          async (parsed): Promise<Profile> => client.profilesCreateOrUpdate(parsed)
        ),
    },
    {
      name: "endpoints_delete",
      description: "Deletes a Traffic Manager endpoint.",
      method: "DELETE",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Delete",
      inputSchema: endpointSchemaParams,
      handler: (input) =>
        run(
          endpointSchemaParams,
          input,
          async (parsed): Promise<DeleteOperationResult | string> => {
            const result = await client.endpointsDelete(parsed);
            return result ?? "deleted";
          }
        ),
    },
    {
      name: "endpoints_get",
      description: "Gets a Traffic Manager endpoint.",
      method: "GET",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Get",
      inputSchema: endpointSchemaParams,
      handler: (input) =>
        run(
          endpointSchemaParams,
          input,
          async (parsed): Promise<Endpoint> => client.endpointsGet(parsed)
        ),
    },
    {
      name: "endpoints_update",
      description: "Updates a Traffic Manager endpoint.",
      method: "PATCH",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Update",
      inputSchema: endpointWriteSchema,
      handler: (input) =>
        run(
          endpointWriteSchema,
          input,
          async (parsed): Promise<Endpoint> => client.endpointsUpdate(parsed)
        ),
    },
    {
      name: "endpoints_create_or_update",
      description: "Creates or updates a Traffic Manager endpoint.",
      method: "PUT",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_CreateOrUpdate",
      inputSchema: endpointWriteSchema,
      handler: (input) =>
        run(
          endpointWriteSchema,
          input,
          async (parsed): Promise<Endpoint> => client.endpointsCreateOrUpdate(parsed)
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
