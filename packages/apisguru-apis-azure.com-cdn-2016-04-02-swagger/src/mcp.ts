import { z } from "zod";
import { CdnClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("The Azure subscription ID.");
const resourceGroupName = z.string().min(1).describe("Name of the resource group within the Azure subscription.");
const profileName = z.string().min(1).describe("Name of the CDN profile within the resource group.");
const endpointName = z.string().min(1).describe("Name of the endpoint within the CDN profile.");
const customDomainName = z.string().min(1).describe("Name of the custom domain within an endpoint.");
const originName = z.string().min(1).describe("Name of the origin, unique within the endpoint.");
const tags = z.record(z.string()).describe("Resource tags.");

const skuSchema = z
  .object({
    name: z
      .enum(["Standard_Verizon", "Premium_Verizon", "Custom_Verizon", "Standard_Akamai"])
      .optional()
      .describe("Name of the pricing tier."),
  })
  .strict();

const deepCreatedOriginSchema = z
  .object({
    name: z.string().min(1).describe("Origin name."),
    properties: z
      .object({
        hostName: z.string().min(1).describe("The address of the origin."),
        httpPort: z.number().int().min(1).max(65535).optional().describe("The HTTP port."),
        httpsPort: z.number().int().min(1).max(65535).optional().describe("The HTTPS port."),
      })
      .strict()
      .optional(),
  })
  .strict();

const queryStringCachingBehavior = z.enum(["IgnoreQueryString", "BypassCaching", "UseQueryString", "NotSet"]);

const profileCreateBody = z
  .object({
    location: z.string().min(1).describe("Profile location."),
    sku: skuSchema,
    tags: tags.optional(),
  })
  .strict();

const profileUpdateBody = z.object({ tags }).strict();

const endpointPropertiesCreate = z
  .object({
    contentTypesToCompress: z.array(z.string()).optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    originHostHeader: z.string().optional(),
    originPath: z.string().optional(),
    origins: z.array(deepCreatedOriginSchema).describe("The set of origins for the CDN endpoint."),
    queryStringCachingBehavior: queryStringCachingBehavior.optional(),
  })
  .strict();

const endpointPropertiesUpdate = z
  .object({
    contentTypesToCompress: z.array(z.string()).optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    originHostHeader: z.string().optional(),
    originPath: z.string().optional(),
    queryStringCachingBehavior: queryStringCachingBehavior.optional(),
  })
  .strict();

const endpointCreateBody = z
  .object({
    location: z.string().min(1).describe("Endpoint location."),
    properties: endpointPropertiesCreate.optional(),
    tags: tags.optional(),
  })
  .strict();

const endpointUpdateBody = z
  .object({
    properties: endpointPropertiesUpdate.optional(),
    tags: tags.optional(),
  })
  .strict();

const customDomainBody = z
  .object({
    properties: z
      .object({ hostName: z.string().min(1).describe("The host name of the custom domain.") })
      .strict()
      .optional(),
  })
  .strict();

const originBody = z
  .object({
    properties: z
      .object({
        hostName: z.string().min(1).describe("The address of the origin."),
        httpPort: z.number().int().min(1).max(65535).optional(),
        httpsPort: z.number().int().min(1).max(65535).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const contentPathsBody = z.object({ contentPaths: z.array(z.string()).describe("Content paths.") }).strict();

const validateCustomDomainBody = z
  .object({ hostName: z.string().min(1).describe("The host name of the custom domain.") })
  .strict();

export const NameAvailabilityInput = z
  .object({
    name: z.string().min(1).describe("The resource name to validate."),
    type: z.literal("Microsoft.Cdn/Profiles/Endpoints").describe("Type of CDN resource used in CheckNameAvailability."),
  })
  .strict();
export const OperationsListInput = z.object({}).strict();
export const ProfilesListBySubscriptionInput = z.object({ subscriptionId }).strict();
export const ProfilesListByResourceGroupInput = z.object({ subscriptionId, resourceGroupName }).strict();
export const ProfilesGetInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const ProfilesCreateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, body: profileCreateBody })
  .strict();
export const ProfilesUpdateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, body: profileUpdateBody })
  .strict();
export const ProfilesDeleteInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const ProfilesGenerateSsoUriInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const EndpointsListInput = z.object({ subscriptionId, resourceGroupName, profileName }).strict();
export const EndpointsGetInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsCreateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: endpointCreateBody })
  .strict();
export const EndpointsUpdateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: endpointUpdateBody })
  .strict();
export const EndpointsDeleteInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsStartInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsStopInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const EndpointsLoadInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: contentPathsBody })
  .strict();
export const EndpointsPurgeInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: contentPathsBody })
  .strict();
export const EndpointsValidateCustomDomainInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, body: validateCustomDomainBody })
  .strict();
export const CustomDomainsListInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const CustomDomainsGetInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, customDomainName })
  .strict();
export const CustomDomainsCreateInput = z
  .object({
    subscriptionId,
    resourceGroupName,
    profileName,
    endpointName,
    customDomainName,
    body: customDomainBody,
  })
  .strict();
export const CustomDomainsUpdateInput = CustomDomainsCreateInput;
export const CustomDomainsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, customDomainName })
  .strict();
export const OriginsListInput = z.object({ subscriptionId, resourceGroupName, profileName, endpointName }).strict();
export const OriginsGetInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, originName })
  .strict();
export const OriginsCreateInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, originName, body: originBody })
  .strict();
export const OriginsUpdateInput = OriginsCreateInput;
export const OriginsDeleteInput = z
  .object({ subscriptionId, resourceGroupName, profileName, endpointName, originName })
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

const PROFILE_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles";
const ENDPOINT_BASE = `${PROFILE_BASE}/{profileName}/endpoints`;
const ENDPOINT_ITEM = `${ENDPOINT_BASE}/{endpointName}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new CdnClient(options);
  return [
    {
      name: "cdn_name_availability_check",
      description: "Checks the availability of a CDN resource name without creating the resource.",
      method: "POST",
      path: "/providers/Microsoft.Cdn/checkNameAvailability",
      operationId: "NameAvailability_CheckNameAvailability",
      inputSchema: NameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = NameAvailabilityInput.parse(input);
        return client.checkNameAvailability(parsed);
      },
    },
    {
      name: "cdn_operations_list",
      description: "Lists all of the available CDN REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Cdn/operations",
      operationId: "Operations_List",
      inputSchema: OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "cdn_profiles_list_by_subscription",
      description: "Lists the CDN profiles within an Azure subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles",
      operationId: "Profiles_ListBySubscriptionId",
      inputSchema: ProfilesListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesListBySubscriptionInput.parse(input);
        return client.listProfilesBySubscriptionId(parsed.subscriptionId);
      },
    },
    {
      name: "cdn_profiles_list_by_resource_group",
      description: "Lists the CDN profiles within a resource group.",
      method: "GET",
      path: PROFILE_BASE,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: ProfilesListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesListByResourceGroupInput.parse(input);
        return client.listProfilesByResourceGroup(parsed);
      },
    },
    {
      name: "cdn_profiles_get",
      description: "Gets a CDN profile with the specified parameters.",
      method: "GET",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_Get",
      inputSchema: ProfilesGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesGetInput.parse(input);
        return client.getProfile(parsed);
      },
    },
    {
      name: "cdn_profiles_create",
      description: "Creates a new CDN profile with the specified parameters.",
      method: "PUT",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_Create",
      inputSchema: ProfilesCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesCreateInput.parse(input);
        return client.createProfile(parsed);
      },
    },
    {
      name: "cdn_profiles_update",
      description: "Updates an existing CDN profile with the specified parameters.",
      method: "PATCH",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_Update",
      inputSchema: ProfilesUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesUpdateInput.parse(input);
        return client.updateProfile(parsed);
      },
    },
    {
      name: "cdn_profiles_delete",
      description: "Deletes an existing CDN profile including all of its subresources.",
      method: "DELETE",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_DeleteIfExists",
      inputSchema: ProfilesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesDeleteInput.parse(input);
        await client.deleteProfile(parsed);
        return { deleted: true };
      },
    },
    {
      name: "cdn_profiles_generate_sso_uri",
      description: "Generates a dynamic SSO URI used to sign in to the CDN Supplemental Portal.",
      method: "POST",
      path: `${PROFILE_BASE}/{profileName}/generateSsoUri`,
      operationId: "Profiles_GenerateSsoUri",
      inputSchema: ProfilesGenerateSsoUriInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = ProfilesGenerateSsoUriInput.parse(input);
        return client.generateSsoUri(parsed);
      },
    },
    {
      name: "cdn_endpoints_list",
      description: "Lists existing CDN endpoints within a profile.",
      method: "GET",
      path: ENDPOINT_BASE,
      operationId: "Endpoints_ListByProfile",
      inputSchema: EndpointsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsListInput.parse(input);
        return client.listEndpoints(parsed);
      },
    },
    {
      name: "cdn_endpoints_get",
      description: "Gets an existing CDN endpoint with the specified parameters.",
      method: "GET",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_Get",
      inputSchema: EndpointsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsGetInput.parse(input);
        return client.getEndpoint(parsed);
      },
    },
    {
      name: "cdn_endpoints_create",
      description: "Creates a new CDN endpoint with the specified parameters.",
      method: "PUT",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_Create",
      inputSchema: EndpointsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsCreateInput.parse(input);
        return client.createEndpoint(parsed);
      },
    },
    {
      name: "cdn_endpoints_update",
      description: "Updates an existing CDN endpoint with the specified parameters.",
      method: "PATCH",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_Update",
      inputSchema: EndpointsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsUpdateInput.parse(input);
        return client.updateEndpoint(parsed);
      },
    },
    {
      name: "cdn_endpoints_delete",
      description: "Deletes an existing CDN endpoint with the specified parameters.",
      method: "DELETE",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_DeleteIfExists",
      inputSchema: EndpointsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsDeleteInput.parse(input);
        await client.deleteEndpoint(parsed);
        return { deleted: true };
      },
    },
    {
      name: "cdn_endpoints_start",
      description: "Starts an existing stopped CDN endpoint.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/start`,
      operationId: "Endpoints_Start",
      inputSchema: EndpointsStartInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsStartInput.parse(input);
        return client.startEndpoint(parsed);
      },
    },
    {
      name: "cdn_endpoints_stop",
      description: "Stops an existing running CDN endpoint.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/stop`,
      operationId: "Endpoints_Stop",
      inputSchema: EndpointsStopInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsStopInput.parse(input);
        return client.stopEndpoint(parsed);
      },
    },
    {
      name: "cdn_endpoints_load_content",
      description: "Forcibly pre-loads CDN endpoint content.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/load`,
      operationId: "Endpoints_LoadContent",
      inputSchema: EndpointsLoadInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsLoadInput.parse(input);
        await client.loadContent(parsed);
        return { accepted: true };
      },
    },
    {
      name: "cdn_endpoints_purge_content",
      description: "Forcibly purges CDN endpoint content.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/purge`,
      operationId: "Endpoints_PurgeContent",
      inputSchema: EndpointsPurgeInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsPurgeInput.parse(input);
        await client.purgeContent(parsed);
        return { accepted: true };
      },
    },
    {
      name: "cdn_endpoints_validate_custom_domain",
      description: "Validates a custom domain mapping to ensure it maps to the correct CNAME in DNS.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/validateCustomDomain`,
      operationId: "Endpoints_ValidateCustomDomain",
      inputSchema: EndpointsValidateCustomDomainInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EndpointsValidateCustomDomainInput.parse(input);
        return client.validateCustomDomain(parsed);
      },
    },
    {
      name: "cdn_custom_domains_list",
      description: "Lists the existing CDN custom domains within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/customDomains`,
      operationId: "CustomDomains_ListByEndpoint",
      inputSchema: CustomDomainsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CustomDomainsListInput.parse(input);
        return client.listCustomDomains(parsed);
      },
    },
    {
      name: "cdn_custom_domains_get",
      description: "Gets an existing CDN custom domain within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_Get",
      inputSchema: CustomDomainsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CustomDomainsGetInput.parse(input);
        return client.getCustomDomain(parsed);
      },
    },
    {
      name: "cdn_custom_domains_create",
      description: "Creates a new CDN custom domain within an endpoint.",
      method: "PUT",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_Create",
      inputSchema: CustomDomainsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CustomDomainsCreateInput.parse(input);
        return client.createCustomDomain(parsed);
      },
    },
    {
      name: "cdn_custom_domains_update",
      description: "Updates an existing CDN custom domain within an endpoint.",
      method: "PATCH",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_Update",
      inputSchema: CustomDomainsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CustomDomainsUpdateInput.parse(input);
        return client.updateCustomDomain(parsed);
      },
    },
    {
      name: "cdn_custom_domains_delete",
      description: "Deletes an existing CDN custom domain within an endpoint.",
      method: "DELETE",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_DeleteIfExists",
      inputSchema: CustomDomainsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = CustomDomainsDeleteInput.parse(input);
        await client.deleteCustomDomain(parsed);
        return { deleted: true };
      },
    },
    {
      name: "cdn_origins_list",
      description: "Lists the existing CDN origins within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/origins`,
      operationId: "Origins_ListByEndpoint",
      inputSchema: OriginsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OriginsListInput.parse(input);
        return client.listOrigins(parsed);
      },
    },
    {
      name: "cdn_origins_get",
      description: "Gets an existing CDN origin within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_Get",
      inputSchema: OriginsGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OriginsGetInput.parse(input);
        return client.getOrigin(parsed);
      },
    },
    {
      name: "cdn_origins_create",
      description: "Creates a new CDN origin within an endpoint.",
      method: "PUT",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_Create",
      inputSchema: OriginsCreateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OriginsCreateInput.parse(input);
        return client.createOrigin(parsed);
      },
    },
    {
      name: "cdn_origins_update",
      description: "Updates an existing CDN origin within an endpoint.",
      method: "PATCH",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_Update",
      inputSchema: OriginsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OriginsUpdateInput.parse(input);
        return client.updateOrigin(parsed);
      },
    },
    {
      name: "cdn_origins_delete",
      description: "Deletes an existing CDN origin within an endpoint.",
      method: "DELETE",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_DeleteIfExists",
      inputSchema: OriginsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = OriginsDeleteInput.parse(input);
        await client.deleteOrigin(parsed);
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
