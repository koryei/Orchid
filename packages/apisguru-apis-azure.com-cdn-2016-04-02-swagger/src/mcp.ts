import { z } from "zod";
import { CdnClient, type ClientOptions } from "./client.js";
import * as S from "./schemas.js";

export * from "./schemas.js";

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
      inputSchema: S.NameAvailabilityInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.checkNameAvailability(S.NameAvailabilityInput.parse(input)),
    },
    {
      name: "cdn_operations_list",
      description: "Lists all of the available CDN REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Cdn/operations",
      operationId: "Operations_List",
      inputSchema: S.OperationsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        S.OperationsListInput.parse(input);
        return client.listOperations();
      },
    },
    {
      name: "cdn_profiles_list_by_subscription",
      description: "Lists the CDN profiles within an Azure subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles",
      operationId: "Profiles_ListBySubscriptionId",
      inputSchema: S.ProfilesListBySubscriptionInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listProfilesBySubscriptionId(S.ProfilesListBySubscriptionInput.parse(input).subscriptionId),
    },
    {
      name: "cdn_profiles_list_by_resource_group",
      description: "Lists the CDN profiles within a resource group.",
      method: "GET",
      path: PROFILE_BASE,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: S.ProfilesListByResourceGroupInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listProfilesByResourceGroup(S.ProfilesListByResourceGroupInput.parse(input)),
    },
    {
      name: "cdn_profiles_get",
      description: "Gets a CDN profile with the specified parameters.",
      method: "GET",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_Get",
      inputSchema: S.ProfilesGetInput,
      handler: async (input: unknown): Promise<unknown> => client.getProfile(S.ProfilesGetInput.parse(input)),
    },
    {
      name: "cdn_profiles_create",
      description: "Creates a new CDN profile with the specified parameters.",
      method: "PUT",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_Create",
      inputSchema: S.ProfilesCreateInput,
      handler: async (input: unknown): Promise<unknown> => client.createProfile(S.ProfilesCreateInput.parse(input)),
    },
    {
      name: "cdn_profiles_update",
      description: "Updates an existing CDN profile with the specified parameters.",
      method: "PATCH",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_Update",
      inputSchema: S.ProfilesUpdateInput,
      handler: async (input: unknown): Promise<unknown> => client.updateProfile(S.ProfilesUpdateInput.parse(input)),
    },
    {
      name: "cdn_profiles_delete",
      description: "Deletes an existing CDN profile including all of its subresources.",
      method: "DELETE",
      path: `${PROFILE_BASE}/{profileName}`,
      operationId: "Profiles_DeleteIfExists",
      inputSchema: S.ProfilesDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.deleteProfile(S.ProfilesDeleteInput.parse(input));
        return { deleted: true };
      },
    },
    {
      name: "cdn_profiles_generate_sso_uri",
      description: "Generates a dynamic SSO URI used to sign in to the CDN Supplemental Portal.",
      method: "POST",
      path: `${PROFILE_BASE}/{profileName}/generateSsoUri`,
      operationId: "Profiles_GenerateSsoUri",
      inputSchema: S.ProfilesGenerateSsoUriInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.generateSsoUri(S.ProfilesGenerateSsoUriInput.parse(input)),
    },
    {
      name: "cdn_endpoints_list",
      description: "Lists existing CDN endpoints within a profile.",
      method: "GET",
      path: ENDPOINT_BASE,
      operationId: "Endpoints_ListByProfile",
      inputSchema: S.EndpointsListInput,
      handler: async (input: unknown): Promise<unknown> => client.listEndpoints(S.EndpointsListInput.parse(input)),
    },
    {
      name: "cdn_endpoints_get",
      description: "Gets an existing CDN endpoint with the specified parameters.",
      method: "GET",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_Get",
      inputSchema: S.EndpointsGetInput,
      handler: async (input: unknown): Promise<unknown> => client.getEndpoint(S.EndpointsGetInput.parse(input)),
    },
    {
      name: "cdn_endpoints_create",
      description: "Creates a new CDN endpoint with the specified parameters.",
      method: "PUT",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_Create",
      inputSchema: S.EndpointsCreateInput,
      handler: async (input: unknown): Promise<unknown> => client.createEndpoint(S.EndpointsCreateInput.parse(input)),
    },
    {
      name: "cdn_endpoints_update",
      description: "Updates an existing CDN endpoint with the specified parameters.",
      method: "PATCH",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_Update",
      inputSchema: S.EndpointsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => client.updateEndpoint(S.EndpointsUpdateInput.parse(input)),
    },
    {
      name: "cdn_endpoints_delete",
      description: "Deletes an existing CDN endpoint with the specified parameters.",
      method: "DELETE",
      path: ENDPOINT_ITEM,
      operationId: "Endpoints_DeleteIfExists",
      inputSchema: S.EndpointsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.deleteEndpoint(S.EndpointsDeleteInput.parse(input));
        return { deleted: true };
      },
    },
    {
      name: "cdn_endpoints_start",
      description: "Starts an existing stopped CDN endpoint.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/start`,
      operationId: "Endpoints_Start",
      inputSchema: S.EndpointsStartInput,
      handler: async (input: unknown): Promise<unknown> => client.startEndpoint(S.EndpointsStartInput.parse(input)),
    },
    {
      name: "cdn_endpoints_stop",
      description: "Stops an existing running CDN endpoint.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/stop`,
      operationId: "Endpoints_Stop",
      inputSchema: S.EndpointsStopInput,
      handler: async (input: unknown): Promise<unknown> => client.stopEndpoint(S.EndpointsStopInput.parse(input)),
    },
    {
      name: "cdn_endpoints_load_content",
      description: "Forcibly pre-loads CDN endpoint content.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/load`,
      operationId: "Endpoints_LoadContent",
      inputSchema: S.EndpointsLoadInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.loadContent(S.EndpointsLoadInput.parse(input));
        return { accepted: true };
      },
    },
    {
      name: "cdn_endpoints_purge_content",
      description: "Forcibly purges CDN endpoint content.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/purge`,
      operationId: "Endpoints_PurgeContent",
      inputSchema: S.EndpointsPurgeInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.purgeContent(S.EndpointsPurgeInput.parse(input));
        return { accepted: true };
      },
    },
    {
      name: "cdn_endpoints_validate_custom_domain",
      description: "Validates a custom domain mapping to ensure it maps to the correct CNAME in DNS.",
      method: "POST",
      path: `${ENDPOINT_ITEM}/validateCustomDomain`,
      operationId: "Endpoints_ValidateCustomDomain",
      inputSchema: S.EndpointsValidateCustomDomainInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.validateCustomDomain(S.EndpointsValidateCustomDomainInput.parse(input)),
    },
    {
      name: "cdn_custom_domains_list",
      description: "Lists the existing CDN custom domains within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/customDomains`,
      operationId: "CustomDomains_ListByEndpoint",
      inputSchema: S.CustomDomainsListInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.listCustomDomains(S.CustomDomainsListInput.parse(input)),
    },
    {
      name: "cdn_custom_domains_get",
      description: "Gets an existing CDN custom domain within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_Get",
      inputSchema: S.CustomDomainsGetInput,
      handler: async (input: unknown): Promise<unknown> => client.getCustomDomain(S.CustomDomainsGetInput.parse(input)),
    },
    {
      name: "cdn_custom_domains_create",
      description: "Creates a new CDN custom domain within an endpoint.",
      method: "PUT",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_Create",
      inputSchema: S.CustomDomainsCreateInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.createCustomDomain(S.CustomDomainsCreateInput.parse(input)),
    },
    {
      name: "cdn_custom_domains_update",
      description: "Updates an existing CDN custom domain within an endpoint.",
      method: "PATCH",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_Update",
      inputSchema: S.CustomDomainsUpdateInput,
      handler: async (input: unknown): Promise<unknown> =>
        client.updateCustomDomain(S.CustomDomainsUpdateInput.parse(input)),
    },
    {
      name: "cdn_custom_domains_delete",
      description: "Deletes an existing CDN custom domain within an endpoint.",
      method: "DELETE",
      path: `${ENDPOINT_ITEM}/customDomains/{customDomainName}`,
      operationId: "CustomDomains_DeleteIfExists",
      inputSchema: S.CustomDomainsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.deleteCustomDomain(S.CustomDomainsDeleteInput.parse(input));
        return { deleted: true };
      },
    },
    {
      name: "cdn_origins_list",
      description: "Lists the existing CDN origins within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/origins`,
      operationId: "Origins_ListByEndpoint",
      inputSchema: S.OriginsListInput,
      handler: async (input: unknown): Promise<unknown> => client.listOrigins(S.OriginsListInput.parse(input)),
    },
    {
      name: "cdn_origins_get",
      description: "Gets an existing CDN origin within an endpoint.",
      method: "GET",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_Get",
      inputSchema: S.OriginsGetInput,
      handler: async (input: unknown): Promise<unknown> => client.getOrigin(S.OriginsGetInput.parse(input)),
    },
    {
      name: "cdn_origins_create",
      description: "Creates a new CDN origin within an endpoint.",
      method: "PUT",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_Create",
      inputSchema: S.OriginsCreateInput,
      handler: async (input: unknown): Promise<unknown> => client.createOrigin(S.OriginsCreateInput.parse(input)),
    },
    {
      name: "cdn_origins_update",
      description: "Updates an existing CDN origin within an endpoint.",
      method: "PATCH",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_Update",
      inputSchema: S.OriginsUpdateInput,
      handler: async (input: unknown): Promise<unknown> => client.updateOrigin(S.OriginsUpdateInput.parse(input)),
    },
    {
      name: "cdn_origins_delete",
      description: "Deletes an existing CDN origin within an endpoint.",
      method: "DELETE",
      path: `${ENDPOINT_ITEM}/origins/{originName}`,
      operationId: "Origins_DeleteIfExists",
      inputSchema: S.OriginsDeleteInput,
      handler: async (input: unknown): Promise<unknown> => {
        await client.deleteOrigin(S.OriginsDeleteInput.parse(input));
        return { deleted: true };
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
