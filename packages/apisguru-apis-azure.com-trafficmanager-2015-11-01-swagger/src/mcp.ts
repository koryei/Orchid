import { z } from "zod";
import { TrafficManagerClient, type ClientOptions } from "./client.js";

const tagsSchema = z.record(z.string()).describe("Resource tags.");

const dnsConfigSchema = z
  .object({
    fqdn: z.string().optional().describe("The fully-qualified domain name (FQDN) of the Traffic Manager profile."),
    relativeName: z.string().optional().describe("The relative DNS name provided by this Traffic Manager profile."),
    ttl: z.number().int().optional().describe("The DNS Time-To-Live (TTL), in seconds."),
  })
  .strict();

const monitorConfigSchema = z
  .object({
    path: z.string().optional().describe("The path relative to the endpoint domain name used to probe for endpoint health."),
    port: z.number().int().optional().describe("The TCP port used to probe for endpoint health."),
    profileMonitorStatus: z.string().optional().describe("The profile-level monitoring status of the profile."),
    protocol: z.string().optional().describe("The protocol (HTTP or HTTPS) used to probe for endpoint health."),
  })
  .strict();

const endpointPropertiesSchema = z
  .object({
    endpointLocation: z.string().optional().describe("The location of the external or nested endpoints."),
    endpointMonitorStatus: z.string().optional().describe("The monitoring status of the endpoint."),
    endpointStatus: z.string().optional().describe("The status of the endpoint: 'Enabled' or 'Disabled'."),
    minChildEndpoints: z.number().int().optional().describe("The minimum number of endpoints that must be available in the child profile."),
    priority: z.number().int().optional().describe("The priority of this endpoint (1 to 1000, lower is higher priority)."),
    target: z.string().optional().describe("The fully-qualified DNS name of the endpoint."),
    targetResourceId: z.string().optional().describe("The Azure Resource URI of the endpoint."),
    weight: z.number().int().optional().describe("The weight of this endpoint when using the 'Weighted' routing method."),
  })
  .strict();

const endpointSchema = z
  .object({
    id: z.string().optional().describe("The ID of the Traffic Manager endpoint."),
    name: z.string().optional().describe("The name of the Traffic Manager endpoint."),
    type: z.string().optional().describe("The endpoint type of the Traffic Manager endpoint."),
    properties: endpointPropertiesSchema.optional().describe("The properties of the Traffic Manager endpoint."),
  })
  .strict();

const profilePropertiesSchema = z
  .object({
    dnsConfig: dnsConfigSchema.optional().describe("The DNS settings in the Traffic Manager profile."),
    endpoints: z.array(endpointSchema).optional().describe("The list of endpoints in the Traffic Manager profile."),
    monitorConfig: monitorConfigSchema.optional().describe("The endpoint monitoring settings in the profile."),
    profileStatus: z.string().optional().describe("The status of the profile: 'Enabled' or 'Disabled'."),
    trafficRoutingMethod: z
      .string()
      .optional()
      .describe("The traffic routing method: 'Performance', 'Weighted' or 'Priority'."),
  })
  .strict();

const profileSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    location: z.string().optional().describe("Resource location."),
    name: z.string().optional().describe("Resource name."),
    tags: tagsSchema.optional(),
    type: z.string().optional().describe("Resource type."),
    properties: profilePropertiesSchema.optional().describe("The properties of the Traffic Manager profile."),
  })
  .strict();

const nameAvailabilityParametersSchema = z
  .object({
    name: z.string().optional().describe("The name of the resource."),
    type: z.string().optional().describe("The type of the resource."),
  })
  .strict();

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const profileName = z.string().min(1).describe("The name of the Traffic Manager profile.");
const endpointType = z.string().min(1).describe("The type of the Traffic Manager endpoint.");
const endpointName = z.string().min(1).describe("The name of the Traffic Manager endpoint.");

export const CheckNameAvailabilityInput = z
  .object({
    body: nameAvailabilityParametersSchema.describe("The Traffic Manager name parameters."),
  })
  .strict();
export const ProfilesListAllInput = z.object({ subscriptionId }).strict();
export const ProfilesListAllInResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ProfilesGetInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const ProfilesCreateOrUpdateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, body: profileSchema.describe("The profile parameters.") })
  .strict();
export const ProfilesUpdateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, body: profileSchema.describe("The profile parameters.") })
  .strict();
export const ProfilesDeleteInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const EndpointsGetInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointType, endpointName })
  .strict();
export const EndpointsCreateOrUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    profileName,
    endpointType,
    endpointName,
    body: endpointSchema.describe("The endpoint parameters."),
  })
  .strict();
export const EndpointsUpdateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    profileName,
    endpointType,
    endpointName,
    body: endpointSchema.describe("The endpoint parameters."),
  })
  .strict();
export const EndpointsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointType, endpointName })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new TrafficManagerClient(options);
  return [
    {
      name: "traffic_manager_profiles_check_name_availability",
      description: "Checks the availability of a Traffic Manager relative DNS name.",
      method: "POST",
      path: "/providers/Microsoft.Network/checkTrafficManagerNameAvailability",
      operationId: "Profiles_CheckTrafficManagerRelativeDnsNameAvailability",
      inputSchema: CheckNameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CheckNameAvailabilityInput.parse(input);
        return client.checkNameAvailability(parsed);
      },
    },
    {
      name: "traffic_manager_profiles_list_all",
      description: "Lists all Traffic Manager profiles within a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/trafficmanagerprofiles",
      operationId: "Profiles_ListAll",
      inputSchema: ProfilesListAllInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesListAllInput.parse(input);
        return client.listAllProfiles(parsed);
      },
    },
    {
      name: "traffic_manager_profiles_list_all_in_resource_group",
      description: "Lists all Traffic Manager profiles within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles",
      operationId: "Profiles_ListAllInResourceGroup",
      inputSchema: ProfilesListAllInResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesListAllInResourceGroupInput.parse(input);
        return client.listProfilesInResourceGroup(parsed);
      },
    },
    {
      name: "traffic_manager_profiles_get",
      description: "Gets a Traffic Manager profile.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_Get",
      inputSchema: ProfilesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesGetInput.parse(input);
        return client.getProfile(parsed);
      },
    },
    {
      name: "traffic_manager_profiles_create_or_update",
      description: "Create or update a Traffic Manager profile.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_CreateOrUpdate",
      inputSchema: ProfilesCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesCreateOrUpdateInput.parse(input);
        return client.createOrUpdateProfile(parsed);
      },
    },
    {
      name: "traffic_manager_profiles_update",
      description: "Update a Traffic Manager profile.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_Update",
      inputSchema: ProfilesUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesUpdateInput.parse(input);
        return client.updateProfile(parsed);
      },
    },
    {
      name: "traffic_manager_profiles_delete",
      description: "Deletes a Traffic Manager profile.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}",
      operationId: "Profiles_Delete",
      inputSchema: ProfilesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesDeleteInput.parse(input);
        await client.deleteProfile(parsed);
        return { deleted: true };
      },
    },
    {
      name: "traffic_manager_endpoints_get",
      description: "Gets a Traffic Manager endpoint.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_Get",
      inputSchema: EndpointsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsGetInput.parse(input);
        return client.getEndpoint(parsed);
      },
    },
    {
      name: "traffic_manager_endpoints_create_or_update",
      description: "Create or update a Traffic Manager endpoint.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_CreateOrUpdate",
      inputSchema: EndpointsCreateOrUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsCreateOrUpdateInput.parse(input);
        return client.createOrUpdateEndpoint(parsed);
      },
    },
    {
      name: "traffic_manager_endpoints_update",
      description: "Update a Traffic Manager endpoint.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_Update",
      inputSchema: EndpointsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsUpdateInput.parse(input);
        return client.updateEndpoint(parsed);
      },
    },
    {
      name: "traffic_manager_endpoints_delete",
      description: "Deletes a Traffic Manager endpoint.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/trafficmanagerprofiles/{profileName}/{endpointType}/{endpointName}",
      operationId: "Endpoints_Delete",
      inputSchema: EndpointsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsDeleteInput.parse(input);
        await client.deleteEndpoint(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
