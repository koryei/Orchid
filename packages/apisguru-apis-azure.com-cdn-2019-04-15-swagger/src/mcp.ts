import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityOutput,
  type CustomDomain,
  type CustomDomainHttpsParameters,
  type CustomDomainListResult,
  type EdgeNode,
  type EdgenodeResult,
  type Endpoint,
  type EndpointListResult,
  type Operation,
  type OperationsListResult,
  type Origin,
  type OriginListResult,
  type Profile,
  type ProfileListResult,
  type ResourceUsageListResult,
  type SsoUri,
  type SupportedOptimizationTypesListResult,
  type ValidateCustomDomainOutput,
  type ValidateProbeOutput,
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

/** Semantic MCP server exposing every CDN management operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2019-04-15-swagger";
const SERVER_VERSION = "0.0.1";

const SUB = "/subscriptions/{subscriptionId}";
const PROFILES = `${SUB}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles`;
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINTS = `${PROFILE}/endpoints`;
const ENDPOINT = `${ENDPOINTS}/{endpointName}`;
const CUSTOM_DOMAINS = `${ENDPOINT}/customDomains`;
const CUSTOM_DOMAIN = `${CUSTOM_DOMAINS}/{customDomainName}`;
const ORIGINS = `${ENDPOINT}/origins`;
const ORIGIN = `${ORIGINS}/{originName}`;
const NAME_AVAILABILITY = "/providers/Microsoft.Cdn/checkNameAvailability";
const SUB_NAME_AVAILABILITY = `${SUB}/providers/Microsoft.Cdn/checkNameAvailability`;

const nameSchema = (label: string, max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[-a-zA-Z0-9._()]+$/)
    .describe(label);

const subscriptionIdSchema = nameSchema("Azure Subscription ID", 256);
const resourceGroupNameSchema = nameSchema("Name of the Resource group within the Azure subscription", 90);
const profileNameSchema = nameSchema("Name of the CDN profile which is unique within the resource group", 260);
const endpointNameSchema = nameSchema("Name of the endpoint under the profile which is unique globally", 260);
const customDomainNameSchema = nameSchema("Name of the custom domain within an endpoint", 260);
const originNameSchema = nameSchema("Name of the origin which is unique within the endpoint", 260);

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-04-15)");

const subscriptionFields = { subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema };
const groupFields = { ...subscriptionFields, resourceGroupName: resourceGroupNameSchema };
const profileFields = { ...groupFields, profileName: profileNameSchema };
const endpointFields = { ...profileFields, endpointName: endpointNameSchema };
const customDomainFields = { ...endpointFields, customDomainName: customDomainNameSchema };
const originFields = { ...endpointFields, originName: originNameSchema };

const globalSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const subscriptionSchema = z.object(subscriptionFields).strict();
const groupSchema = z.object(groupFields).strict();
const profileSchema = z.object(profileFields).strict();
const endpointSchema = z.object(endpointFields).strict();
const customDomainSchema = z.object(customDomainFields).strict();
const originSchema = z.object(originFields).strict();

const tagsSchema = z.record(z.string()).optional().describe("Resource tags");

const skuSchema = z
  .object({
    name: z
      .enum([
        "Standard_Verizon",
        "Premium_Verizon",
        "Custom_Verizon",
        "Standard_Akamai",
        "Standard_ChinaCdn",
        "Standard_Microsoft",
        "Premium_ChinaCdn",
      ])
      .optional()
      .describe("Name of the pricing tier"),
  })
  .strict();

const profilePropertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    resourceState: z.enum(["Creating", "Active", "Deleting", "Disabled"]).optional(),
  })
  .strict();

const profileBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location"),
    sku: skuSchema,
    tags: tagsSchema,
    properties: profilePropertiesSchema.optional(),
  })
  .strict();

const profileUpdateBodySchema = z.object({ tags: tagsSchema }).strict();

const geoFilterSchema = z
  .object({
    relativePath: z.string(),
    action: z.enum(["Block", "Allow"]),
    countryCodes: z.array(z.string()),
  })
  .strict();

const optimizationTypeSchema = z.enum([
  "GeneralWebDelivery",
  "GeneralMediaStreaming",
  "VideoOnDemandMediaStreaming",
  "LargeFileDownload",
  "DynamicSiteAcceleration",
]);

const queryStringCachingBehaviorSchema = z.enum([
  "IgnoreQueryString",
  "BypassCaching",
  "UseQueryString",
  "NotSet",
]);

const deepCreatedOriginSchema = z
  .object({
    name: z.string().min(1),
    properties: z
      .object({
        hostName: z.string().min(1),
        httpPort: z.number().int().min(1).max(65535).optional(),
        httpsPort: z.number().int().min(1).max(65535).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const endpointPropertiesUpdateSchema = z
  .object({
    contentTypesToCompress: z.array(z.string()).optional(),
    geoFilters: z.array(geoFilterSchema).optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    optimizationType: optimizationTypeSchema.optional(),
    originHostHeader: z.string().optional(),
    originPath: z.string().optional(),
    probePath: z.string().optional(),
    queryStringCachingBehavior: queryStringCachingBehaviorSchema.optional(),
  })
  .strict();

const endpointBodySchema = z
  .object({
    location: z.string().min(1),
    tags: tagsSchema,
    properties: endpointPropertiesUpdateSchema.extend({ origins: z.array(deepCreatedOriginSchema) }).strict(),
  })
  .strict();

const endpointUpdateBodySchema = z
  .object({
    tags: tagsSchema,
    properties: endpointPropertiesUpdateSchema.optional(),
  })
  .strict();

const customDomainBodySchema = z
  .object({
    properties: z.object({ hostName: z.string().min(1) }).strict(),
  })
  .strict();

const httpsParametersSchema = z
  .object({
    certificateSource: z.enum(["AzureKeyVault", "Cdn"]),
    protocolType: z.enum(["ServerNameIndication", "IPBased"]),
    minimumTlsVersion: z.enum(["None", "TLS10", "TLS12"]).optional(),
  })
  .strict();

const originUpdateBodySchema = z
  .object({
    properties: z
      .object({
        hostName: z.string().optional(),
        httpPort: z.number().int().min(1).max(65535).optional(),
        httpsPort: z.number().int().min(1).max(65535).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const contentPathsSchema = z.array(z.string().min(1)).min(1).describe("Paths of the content to process");

const checkNameAvailabilityBodySchema = z
  .object({
    name: z.string().min(1).describe("The resource name to validate"),
    type: z.literal("Microsoft.Cdn/Profiles/Endpoints").describe("Type of CDN resource"),
  })
  .strict();

const validateProbeBodySchema = z
  .object({ probeURL: z.string().min(1).describe("The probe URL to validate") })
  .strict();

const validateCustomDomainBodySchema = z
  .object({ hostName: z.string().min(1).describe("The host name of the custom domain") })
  .strict();

const profilePutSchema = z.object({ ...profileFields, body: profileBodySchema }).strict();
const profilePatchSchema = z.object({ ...profileFields, body: profileUpdateBodySchema }).strict();
const endpointPutSchema = z.object({ ...endpointFields, body: endpointBodySchema }).strict();
const endpointPatchSchema = z.object({ ...endpointFields, body: endpointUpdateBodySchema }).strict();
const customDomainPutSchema = z.object({ ...customDomainFields, body: customDomainBodySchema }).strict();
const customDomainHttpsToolSchema = z
  .object({ ...customDomainFields, body: httpsParametersSchema.optional() })
  .strict();
const originPatchSchema = z.object({ ...originFields, body: originUpdateBodySchema }).strict();
const subscriptionBodySchema = z.object({ ...subscriptionFields, body: checkNameAvailabilityBodySchema }).strict();
const subscriptionProbeSchema = z.object({ ...subscriptionFields, body: validateProbeBodySchema }).strict();
const endpointDomainValidationSchema = z
  .object({ ...endpointFields, body: validateCustomDomainBodySchema })
  .strict();
const endpointContentSchema = z.object({ ...endpointFields, contentPaths: contentPathsSchema }).strict();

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

interface CallOptions {
  readonly apiVersion?: string;
}

interface SubscriptionInput {
  subscriptionId: string;
  apiVersion?: string;
}

interface GroupInput extends SubscriptionInput {
  resourceGroupName: string;
}

interface ProfileInput extends GroupInput {
  profileName: string;
}

interface EndpointInput extends ProfileInput {
  endpointName: string;
}

interface CustomDomainInput extends EndpointInput {
  customDomainName: string;
}

interface OriginInput extends EndpointInput {
  originName: string;
}

function callOptions(parsed: { apiVersion?: string }): CallOptions {
  return { apiVersion: parsed.apiVersion };
}

function subscriptionArgs(parsed: SubscriptionInput): { subscriptionId: string } {
  return { subscriptionId: parsed.subscriptionId };
}

function groupArgs(parsed: GroupInput): { subscriptionId: string; resourceGroupName: string } {
  return { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName };
}

function profileArgs(parsed: ProfileInput): {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
} {
  return { ...groupArgs(parsed), profileName: parsed.profileName };
}

function endpointArgs(parsed: EndpointInput): {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
  endpointName: string;
} {
  return { ...profileArgs(parsed), endpointName: parsed.endpointName };
}

function customDomainArgs(parsed: CustomDomainInput): {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
  endpointName: string;
  customDomainName: string;
} {
  return { ...endpointArgs(parsed), customDomainName: parsed.customDomainName };
}

function originArgs(parsed: OriginInput): {
  subscriptionId: string;
  resourceGroupName: string;
  profileName: string;
  endpointName: string;
  originName: string;
} {
  return { ...endpointArgs(parsed), originName: parsed.originName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "check_name_availability",
      description:
        "Check the availability of a CDN resource name that is globally unique, such as a CDN endpoint name: POST /providers/Microsoft.Cdn/checkNameAvailability.",
      method: "POST",
      path: NAME_AVAILABILITY,
      operationId: "CheckNameAvailability",
      inputSchema: subscriptionBodySchema,
      handler: (input) =>
        run(subscriptionBodySchema, input, async (parsed): Promise<CheckNameAvailabilityOutput> =>
          client.checkNameAvailability(parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "edge_nodes_list",
      description:
        "List the global Point of Presence (POP) edge nodes used to deliver CDN content: GET /providers/Microsoft.Cdn/edgenodes.",
      method: "GET",
      path: "/providers/Microsoft.Cdn/edgenodes",
      operationId: "EdgeNodes_List",
      inputSchema: globalSchema,
      handler: (input) =>
        run(globalSchema, input, async (parsed): Promise<EdgenodeResult> =>
          client.edgeNodesList(callOptions(parsed))
        ),
    },
    {
      name: "operations_list",
      description: "List all available CDN REST API operations: GET /providers/Microsoft.Cdn/operations.",
      method: "GET",
      path: "/providers/Microsoft.Cdn/operations",
      operationId: "Operations_List",
      inputSchema: globalSchema,
      handler: (input) =>
        run(globalSchema, input, async (parsed): Promise<OperationsListResult> =>
          client.operationsList(callOptions(parsed))
        ),
    },
    {
      name: "check_name_availability_with_subscription",
      description:
        "Check the availability of a globally unique CDN resource name within a subscription: POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkNameAvailability.",
      method: "POST",
      path: SUB_NAME_AVAILABILITY,
      operationId: "CheckNameAvailabilityWithSubscription",
      inputSchema: subscriptionBodySchema,
      handler: (input) =>
        run(subscriptionBodySchema, input, async (parsed): Promise<CheckNameAvailabilityOutput> =>
          client.checkNameAvailabilityWithSubscription(subscriptionArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "resource_usage_list",
      description:
        "Check the quota and actual usage of the CDN profiles under a subscription: POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/checkResourceUsage.",
      method: "POST",
      path: `${SUB}/providers/Microsoft.Cdn/checkResourceUsage`,
      operationId: "ResourceUsage_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ResourceUsageListResult> =>
          client.resourceUsageList(subscriptionArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "profiles_list",
      description:
        "List all CDN profiles within an Azure subscription: GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles.",
      method: "GET",
      path: `${SUB}/providers/Microsoft.Cdn/profiles`,
      operationId: "Profiles_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ProfileListResult> =>
          client.profilesList(subscriptionArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "validate_probe",
      description:
        "Check whether a probe path is valid and reachable on the origin server: POST /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/validateProbe.",
      method: "POST",
      path: `${SUB}/providers/Microsoft.Cdn/validateProbe`,
      operationId: "ValidateProbe",
      inputSchema: subscriptionProbeSchema,
      handler: (input) =>
        run(subscriptionProbeSchema, input, async (parsed): Promise<ValidateProbeOutput> =>
          client.validateProbe(subscriptionArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description:
        "List all CDN profiles within a resource group: GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles.",
      method: "GET",
      path: PROFILES,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: groupSchema,
      handler: (input) =>
        run(groupSchema, input, async (parsed): Promise<ProfileListResult> =>
          client.profilesListByResourceGroup(groupArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "profiles_delete",
      description: "Delete a CDN profile and all of its sub-resources: DELETE .../profiles/{profileName}.",
      method: "DELETE",
      path: PROFILE,
      operationId: "Profiles_Delete",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<string> => {
          await client.profilesDelete(profileArgs(parsed), callOptions(parsed));
          return "Accepted: profile deletion requested";
        }),
    },
    {
      name: "profiles_get",
      description: "Get a CDN profile by name: GET .../profiles/{profileName}.",
      method: "GET",
      path: PROFILE,
      operationId: "Profiles_Get",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<Profile> =>
          client.profilesGet(profileArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "profiles_update",
      description: "Update the tags of an existing CDN profile: PATCH .../profiles/{profileName}.",
      method: "PATCH",
      path: PROFILE,
      operationId: "Profiles_Update",
      inputSchema: profilePatchSchema,
      handler: (input) =>
        run(profilePatchSchema, input, async (parsed): Promise<Profile> =>
          client.profilesUpdate(profileArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "profiles_create",
      description: "Create a new CDN profile: PUT .../profiles/{profileName}.",
      method: "PUT",
      path: PROFILE,
      operationId: "Profiles_Create",
      inputSchema: profilePutSchema,
      handler: (input) =>
        run(profilePutSchema, input, async (parsed): Promise<Profile> =>
          client.profilesCreate(profileArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "profiles_list_resource_usage",
      description:
        "Check the quota and actual usage of endpoints under a CDN profile: POST .../profiles/{profileName}/checkResourceUsage.",
      method: "POST",
      path: `${PROFILE}/checkResourceUsage`,
      operationId: "Profiles_ListResourceUsage",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<ResourceUsageListResult> =>
          client.profilesListResourceUsage(profileArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "endpoints_list_by_profile",
      description: "List existing CDN endpoints of a profile: GET .../profiles/{profileName}/endpoints.",
      method: "GET",
      path: ENDPOINTS,
      operationId: "Endpoints_ListByProfile",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<EndpointListResult> =>
          client.endpointsListByProfile(profileArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "endpoints_delete",
      description: "Delete an existing CDN endpoint: DELETE .../endpoints/{endpointName}.",
      method: "DELETE",
      path: ENDPOINT,
      operationId: "Endpoints_Delete",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<string> => {
          await client.endpointsDelete(endpointArgs(parsed), callOptions(parsed));
          return "Accepted: endpoint deletion requested";
        }),
    },
    {
      name: "endpoints_get",
      description: "Get an existing CDN endpoint: GET .../endpoints/{endpointName}.",
      method: "GET",
      path: ENDPOINT,
      operationId: "Endpoints_Get",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsGet(endpointArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "endpoints_update",
      description:
        "Update the tags or origin host header of an existing CDN endpoint: PATCH .../endpoints/{endpointName}.",
      method: "PATCH",
      path: ENDPOINT,
      operationId: "Endpoints_Update",
      inputSchema: endpointPatchSchema,
      handler: (input) =>
        run(endpointPatchSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsUpdate(endpointArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "endpoints_create",
      description: "Create a new CDN endpoint: PUT .../endpoints/{endpointName}.",
      method: "PUT",
      path: ENDPOINT,
      operationId: "Endpoints_Create",
      inputSchema: endpointPutSchema,
      handler: (input) =>
        run(endpointPutSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsCreate(endpointArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "endpoints_list_resource_usage",
      description:
        "Check the quota and usage of geo filters and custom domains under an endpoint: POST .../endpoints/{endpointName}/checkResourceUsage.",
      method: "POST",
      path: `${ENDPOINT}/checkResourceUsage`,
      operationId: "Endpoints_ListResourceUsage",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<ResourceUsageListResult> =>
          client.endpointsListResourceUsage(endpointArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "custom_domains_list_by_endpoint",
      description: "List existing custom domains within an endpoint: GET .../endpoints/{endpointName}/customDomains.",
      method: "GET",
      path: CUSTOM_DOMAINS,
      operationId: "CustomDomains_ListByEndpoint",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<CustomDomainListResult> =>
          client.customDomainsListByEndpoint(endpointArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "custom_domains_delete",
      description:
        "Delete an existing custom domain within an endpoint: DELETE .../customDomains/{customDomainName}.",
      method: "DELETE",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Delete",
      inputSchema: customDomainSchema,
      handler: (input) =>
        run(customDomainSchema, input, async (parsed): Promise<CustomDomain> =>
          client.customDomainsDelete(customDomainArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "custom_domains_get",
      description: "Get an existing custom domain within an endpoint: GET .../customDomains/{customDomainName}.",
      method: "GET",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Get",
      inputSchema: customDomainSchema,
      handler: (input) =>
        run(customDomainSchema, input, async (parsed): Promise<CustomDomain> =>
          client.customDomainsGet(customDomainArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "custom_domains_create",
      description: "Create a new custom domain within an endpoint: PUT .../customDomains/{customDomainName}.",
      method: "PUT",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Create",
      inputSchema: customDomainPutSchema,
      handler: (input) =>
        run(customDomainPutSchema, input, async (parsed): Promise<CustomDomain> =>
          client.customDomainsCreate(customDomainArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "custom_domains_disable_custom_https",
      description: "Disable HTTPS delivery of a custom domain: POST .../customDomains/{customDomainName}/disableCustomHttps.",
      method: "POST",
      path: `${CUSTOM_DOMAIN}/disableCustomHttps`,
      operationId: "CustomDomains_DisableCustomHttps",
      inputSchema: customDomainSchema,
      handler: (input) =>
        run(customDomainSchema, input, async (parsed): Promise<CustomDomain> =>
          client.customDomainsDisableCustomHttps(customDomainArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "custom_domains_enable_custom_https",
      description:
        "Enable HTTPS delivery of a custom domain, using a CDN managed or user provided certificate: POST .../customDomains/{customDomainName}/enableCustomHttps.",
      method: "POST",
      path: `${CUSTOM_DOMAIN}/enableCustomHttps`,
      operationId: "CustomDomains_EnableCustomHttps",
      inputSchema: customDomainHttpsToolSchema,
      handler: (input) =>
        run(customDomainHttpsToolSchema, input, async (parsed): Promise<CustomDomain> =>
          client.customDomainsEnableCustomHttps(
            customDomainArgs(parsed),
            parsed.body as CustomDomainHttpsParameters | undefined,
            callOptions(parsed)
          )
        ),
    },
    {
      name: "endpoints_load_content",
      description: "Pre-load content into the CDN, available for Verizon profiles: POST .../endpoints/{endpointName}/load.",
      method: "POST",
      path: `${ENDPOINT}/load`,
      operationId: "Endpoints_LoadContent",
      inputSchema: endpointContentSchema,
      handler: (input) =>
        run(endpointContentSchema, input, async (parsed): Promise<string> => {
          await client.endpointsLoadContent(
            endpointArgs(parsed),
            { contentPaths: parsed.contentPaths },
            callOptions(parsed)
          );
          return "Accepted: content load requested";
        }),
    },
    {
      name: "origins_list_by_endpoint",
      description: "List existing origins within an endpoint: GET .../endpoints/{endpointName}/origins.",
      method: "GET",
      path: ORIGINS,
      operationId: "Origins_ListByEndpoint",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<OriginListResult> =>
          client.originsListByEndpoint(endpointArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "origins_get",
      description: "Get an existing origin within an endpoint: GET .../origins/{originName}.",
      method: "GET",
      path: ORIGIN,
      operationId: "Origins_Get",
      inputSchema: originSchema,
      handler: (input) =>
        run(originSchema, input, async (parsed): Promise<Origin> =>
          client.originsGet(originArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "origins_update",
      description: "Update an existing origin within an endpoint: PATCH .../origins/{originName}.",
      method: "PATCH",
      path: ORIGIN,
      operationId: "Origins_Update",
      inputSchema: originPatchSchema,
      handler: (input) =>
        run(originPatchSchema, input, async (parsed): Promise<Origin> =>
          client.originsUpdate(originArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "endpoints_purge_content",
      description: "Remove content from the CDN: POST .../endpoints/{endpointName}/purge.",
      method: "POST",
      path: `${ENDPOINT}/purge`,
      operationId: "Endpoints_PurgeContent",
      inputSchema: endpointContentSchema,
      handler: (input) =>
        run(endpointContentSchema, input, async (parsed): Promise<string> => {
          await client.endpointsPurgeContent(
            endpointArgs(parsed),
            { contentPaths: parsed.contentPaths },
            callOptions(parsed)
          );
          return "Accepted: content purge requested";
        }),
    },
    {
      name: "endpoints_start",
      description: "Start an existing stopped CDN endpoint: POST .../endpoints/{endpointName}/start.",
      method: "POST",
      path: `${ENDPOINT}/start`,
      operationId: "Endpoints_Start",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsStart(endpointArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "endpoints_stop",
      description: "Stop an existing running CDN endpoint: POST .../endpoints/{endpointName}/stop.",
      method: "POST",
      path: `${ENDPOINT}/stop`,
      operationId: "Endpoints_Stop",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsStop(endpointArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "endpoints_validate_custom_domain",
      description:
        "Validate that a custom domain maps to the correct CDN endpoint in DNS: POST .../endpoints/{endpointName}/validateCustomDomain.",
      method: "POST",
      path: `${ENDPOINT}/validateCustomDomain`,
      operationId: "Endpoints_ValidateCustomDomain",
      inputSchema: endpointDomainValidationSchema,
      handler: (input) =>
        run(endpointDomainValidationSchema, input, async (parsed): Promise<ValidateCustomDomainOutput> =>
          client.endpointsValidateCustomDomain(endpointArgs(parsed), parsed.body, callOptions(parsed))
        ),
    },
    {
      name: "profiles_generate_sso_uri",
      description:
        "Generate a dynamic SSO URI used to sign in to the CDN supplemental portal: POST .../profiles/{profileName}/generateSsoUri.",
      method: "POST",
      path: `${PROFILE}/generateSsoUri`,
      operationId: "Profiles_GenerateSsoUri",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<SsoUri> =>
          client.profilesGenerateSsoUri(profileArgs(parsed), callOptions(parsed))
        ),
    },
    {
      name: "profiles_list_supported_optimization_types",
      description:
        "Get the optimization types supported by a profile: POST .../profiles/{profileName}/getSupportedOptimizationTypes.",
      method: "POST",
      path: `${PROFILE}/getSupportedOptimizationTypes`,
      operationId: "Profiles_ListSupportedOptimizationTypes",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<SupportedOptimizationTypesListResult> =>
          client.profilesListSupportedOptimizationTypes(profileArgs(parsed), callOptions(parsed))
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

export type { EdgeNode, Operation };
