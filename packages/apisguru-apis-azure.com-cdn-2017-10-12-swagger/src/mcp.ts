import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityOutput,
  type ClientOptions,
  type CustomDomain,
  type CustomDomainHttpsParameters,
  type EdgeNode,
  type Endpoint,
  type Operation,
  type Origin,
  type PageResult,
  type Profile,
  type ResourceUsage,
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

/** Semantic MCP server exposing every operation of the CDN management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2017-10-12-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER = "/providers/Microsoft.Cdn";
const P_CHECK_NAME = `${PROVIDER}/checkNameAvailability`;
const P_EDGE_NODES = `${PROVIDER}/edgenodes`;
const P_OPERATIONS = `${PROVIDER}/operations`;
const P_SUB = "/subscriptions/{subscriptionId}";
const P_SUB_CDN = `${P_SUB}${PROVIDER}`;
const P_SUB_CHECK_NAME = `${P_SUB_CDN}/checkNameAvailability`;
const P_SUB_USAGE = `${P_SUB_CDN}/checkResourceUsage`;
const P_SUB_PROFILES = `${P_SUB_CDN}/profiles`;
const P_SUB_VALIDATE_PROBE = `${P_SUB_CDN}/validateProbe`;
const P_RG_PROFILES = `${P_SUB}/resourceGroups/{resourceGroupName}${PROVIDER}/profiles`;
const P_PROFILE = `${P_RG_PROFILES}/{profileName}`;
const P_PROFILE_USAGE = `${P_PROFILE}/checkResourceUsage`;
const P_ENDPOINTS = `${P_PROFILE}/endpoints`;
const P_ENDPOINT = `${P_ENDPOINTS}/{endpointName}`;
const P_ENDPOINT_USAGE = `${P_ENDPOINT}/checkResourceUsage`;
const P_CUSTOM_DOMAINS = `${P_ENDPOINT}/customDomains`;
const P_CUSTOM_DOMAIN = `${P_CUSTOM_DOMAINS}/{customDomainName}`;
const P_CUSTOM_DOMAIN_DISABLE = `${P_CUSTOM_DOMAIN}/disableCustomHttps`;
const P_CUSTOM_DOMAIN_ENABLE = `${P_CUSTOM_DOMAIN}/enableCustomHttps`;
const P_ENDPOINT_LOAD = `${P_ENDPOINT}/load`;
const P_ORIGINS = `${P_ENDPOINT}/origins`;
const P_ORIGIN = `${P_ORIGINS}/{originName}`;
const P_ENDPOINT_PURGE = `${P_ENDPOINT}/purge`;
const P_ENDPOINT_START = `${P_ENDPOINT}/start`;
const P_ENDPOINT_STOP = `${P_ENDPOINT}/stop`;
const P_ENDPOINT_VALIDATE = `${P_ENDPOINT}/validateCustomDomain`;
const P_PROFILE_SSO = `${P_PROFILE}/generateSsoUri`;
const P_PROFILE_OPTIMIZATIONS = `${P_PROFILE}/getSupportedOptimizationTypes`;

const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to use with the client request, e.g. 2017-10-12");

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Azure Subscription ID.");

const resourceGroupNameField = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("Name of the Resource group within the Azure subscription.");

const profileNameField = z
  .string()
  .min(1)
  .describe("Name of the CDN profile which is unique within the resource group.");

const endpointNameField = z
  .string()
  .min(1)
  .describe("Name of the endpoint under the profile which is unique globally.");

const originNameField = z
  .string()
  .min(1)
  .describe("Name of the origin which is unique within the endpoint.");

const customDomainNameField = z
  .string()
  .min(1)
  .describe("Name of the custom domain within an endpoint.");

const providerOnlySchema = z.object({ apiVersion: apiVersionField }).strict();
const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdField, apiVersion: apiVersionField })
  .strict();
const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    apiVersion: apiVersionField,
  })
  .strict();
const profileSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    profileName: profileNameField,
    apiVersion: apiVersionField,
  })
  .strict();
const endpointSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    profileName: profileNameField,
    endpointName: endpointNameField,
    apiVersion: apiVersionField,
  })
  .strict();
const customDomainSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    profileName: profileNameField,
    endpointName: endpointNameField,
    customDomainName: customDomainNameField,
    apiVersion: apiVersionField,
  })
  .strict();
const originSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    profileName: profileNameField,
    endpointName: endpointNameField,
    originName: originNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const skuNameSchema = z.enum([
  "Standard_Verizon",
  "Premium_Verizon",
  "Custom_Verizon",
  "Standard_Akamai",
  "Standard_ChinaCdn",
  "Premium_ChinaCdn",
  "Standard_Microsoft",
]);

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

const checkNameAvailabilityBodySchema = z
  .object({
    name: z.string().min(1).describe("The resource name to validate."),
    type: z.enum(["Microsoft.Cdn/Profiles/Endpoints"]).describe("Type of CDN resource."),
  })
  .strict();

const validateProbeBodySchema = z
  .object({ probeURL: z.string().min(1).describe("The probe URL to validate.") })
  .strict();

const validateCustomDomainBodySchema = z
  .object({ hostName: z.string().min(1).describe("The host name of the custom domain.") })
  .strict();

const contentPathsSchema = z
  .array(z.string().min(1))
  .min(1)
  .describe("The path to the content, e.g. /pictures/city.png or /pictures/*.");

const loadBodySchema = z.object({ contentPaths: contentPathsSchema }).strict();
const purgeBodySchema = z.object({ contentPaths: contentPathsSchema }).strict();

const profileUpdateBodySchema = z
  .object({ tags: z.record(z.string()).optional().describe("Profile tags") })
  .strict();

const profileBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional(),
    sku: z.object({ name: skuNameSchema.optional() }).strict().describe("The pricing tier of the profile."),
    properties: z
      .object({
        provisioningState: z.string().optional(),
        resourceState: z.enum(["Creating", "Active", "Deleting", "Disabled"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const geoFilterSchema = z
  .object({
    relativePath: z.string().min(1),
    action: z.enum(["Block", "Allow"]),
    countryCodes: z.array(z.string().length(2)),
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

const endpointUpdateBodySchema = z
  .object({
    properties: endpointPropertiesUpdateSchema.optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();

const deepCreatedOriginSchema = z
  .object({
    name: z.string().min(1).describe("Origin name"),
    properties: z
      .object({
        hostName: z.string().min(1).describe("The address of the origin."),
        httpPort: z.number().int().min(1).max(65535).optional(),
        httpsPort: z.number().int().min(1).max(65535).optional(),
      })
      .strict(),
  })
  .strict();

const endpointBodySchema = z
  .object({
    location: z.string().min(1).describe("Resource location."),
    tags: z.record(z.string()).optional(),
    properties: endpointPropertiesUpdateSchema
      .extend({ origins: z.array(deepCreatedOriginSchema).min(1).describe("The source of the content.") })
      .strict(),
  })
  .strict();

const originUpdateBodySchema = z
  .object({
    properties: z
      .object({
        hostName: z.string().min(1).optional(),
        httpPort: z.number().int().min(1).max(65535).optional(),
        httpsPort: z.number().int().min(1).max(65535).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const customDomainBodySchema = z
  .object({
    properties: z
      .object({ hostName: z.string().min(1).describe("The host name of the custom domain.") })
      .strict()
      .optional(),
  })
  .strict();

const cdnCertificateSourceSchema = z
  .object({
    "@odata.type": z.literal("#Microsoft.Azure.Cdn.Models.CdnCertificateSourceParameters"),
    certificateType: z.enum(["Shared", "Dedicated"]),
  })
  .strict();

const keyVaultCertificateSourceSchema = z
  .object({
    "@odata.type": z.literal("#Microsoft.Azure.Cdn.Models.KeyVaultCertificateSourceParameters"),
    subscriptionId: z.string().min(1),
    resourceGroupName: z.string().min(1),
    vaultName: z.string().min(1),
    secretName: z.string().min(1),
    secretVersion: z.string().min(1),
    updateRule: z.literal("NoAction"),
    deleteRule: z.literal("NoAction"),
  })
  .strict();

const customDomainHttpsBodySchema = z
  .object({
    certificateSource: z.enum(["AzureKeyVault", "Cdn"]),
    protocolType: z.enum(["ServerNameIndication", "IPBased"]),
    certificateSourceParameters: z
      .union([cdnCertificateSourceSchema, keyVaultCertificateSourceSchema])
      .optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "check_name_availability",
      description: "Checks the availability of a globally unique CDN resource name.",
      method: "POST",
      path: P_CHECK_NAME,
      operationId: "CheckNameAvailability",
      inputSchema: providerOnlySchema.extend({ body: checkNameAvailabilityBodySchema }).strict(),
      handler: (input) =>
        run(
          providerOnlySchema.extend({ body: checkNameAvailabilityBodySchema }).strict(),
          input,
          async (parsed): Promise<CheckNameAvailabilityOutput> =>
            client.checkNameAvailability(parsed.body, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "edge_nodes_list",
      description: "Lists the global points of presence used to deliver CDN content.",
      method: "GET",
      path: P_EDGE_NODES,
      operationId: "EdgeNodes_List",
      inputSchema: providerOnlySchema,
      handler: (input) =>
        run(providerOnlySchema, input, async (parsed): Promise<PageResult<EdgeNode>> =>
          client.edgeNodesList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_list",
      description: "Lists all of the available CDN REST API operations.",
      method: "GET",
      path: P_OPERATIONS,
      operationId: "Operations_List",
      inputSchema: providerOnlySchema,
      handler: (input) =>
        run(providerOnlySchema, input, async (parsed): Promise<PageResult<Operation>> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "check_name_availability_with_subscription",
      description: "Checks the availability of a globally unique CDN resource name within a subscription.",
      method: "POST",
      path: P_SUB_CHECK_NAME,
      operationId: "CheckNameAvailabilityWithSubscription",
      inputSchema: subscriptionSchema.extend({ body: checkNameAvailabilityBodySchema }).strict(),
      handler: (input) =>
        run(
          subscriptionSchema.extend({ body: checkNameAvailabilityBodySchema }).strict(),
          input,
          async (parsed): Promise<CheckNameAvailabilityOutput> =>
            client.checkNameAvailabilityWithSubscription(
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
              parsed.body
            )
        ),
    },
    {
      name: "resource_usage_list",
      description: "Checks the quota and actual usage of the CDN profiles under a subscription.",
      method: "POST",
      path: P_SUB_USAGE,
      operationId: "ResourceUsage_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PageResult<ResourceUsage>> =>
          client.resourceUsageList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_list",
      description: "Lists all of the CDN profiles within an Azure subscription.",
      method: "GET",
      path: P_SUB_PROFILES,
      operationId: "Profiles_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PageResult<Profile>> =>
          client.profilesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "validate_probe",
      description: "Checks whether a probe path is valid and the file can be accessed.",
      method: "POST",
      path: P_SUB_VALIDATE_PROBE,
      operationId: "ValidateProbe",
      inputSchema: subscriptionSchema.extend({ body: validateProbeBodySchema }).strict(),
      handler: (input) =>
        run(
          subscriptionSchema.extend({ body: validateProbeBodySchema }).strict(),
          input,
          async (parsed): Promise<ValidateProbeOutput> =>
            client.validateProbe(
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
              parsed.body
            )
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description: "Lists all of the CDN profiles within a resource group.",
      method: "GET",
      path: P_RG_PROFILES,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<PageResult<Profile>> =>
          client.profilesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_delete",
      description: "Deletes an existing CDN profile together with all of its sub-resources.",
      method: "DELETE",
      path: P_PROFILE,
      operationId: "Profiles_Delete",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<void> =>
          client.profilesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_get",
      description: "Gets a CDN profile with the specified profile name.",
      method: "GET",
      path: P_PROFILE,
      operationId: "Profiles_Get",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<Profile> =>
          client.profilesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_update",
      description: "Updates an existing CDN profile with the specified profile name.",
      method: "PATCH",
      path: P_PROFILE,
      operationId: "Profiles_Update",
      inputSchema: profileSchema.extend({ body: profileUpdateBodySchema }).strict(),
      handler: (input) =>
        run(
          profileSchema.extend({ body: profileUpdateBodySchema }).strict(),
          input,
          async (parsed): Promise<Profile> =>
            client.profilesUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "profiles_create",
      description: "Creates a new CDN profile with a profile name under the specified subscription and resource group.",
      method: "PUT",
      path: P_PROFILE,
      operationId: "Profiles_Create",
      inputSchema: profileSchema.extend({ body: profileBodySchema }).strict(),
      handler: (input) =>
        run(
          profileSchema.extend({ body: profileBodySchema }).strict(),
          input,
          async (parsed): Promise<Profile> =>
            client.profilesCreate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "profiles_list_resource_usage",
      description: "Checks the quota and actual usage of endpoints under the given CDN profile.",
      method: "POST",
      path: P_PROFILE_USAGE,
      operationId: "Profiles_ListResourceUsage",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<PageResult<ResourceUsage>> =>
          client.profilesListResourceUsage({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_list_by_profile",
      description: "Lists existing CDN endpoints of a profile.",
      method: "GET",
      path: P_ENDPOINTS,
      operationId: "Endpoints_ListByProfile",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<PageResult<Endpoint>> =>
          client.endpointsListByProfile({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_delete",
      description: "Deletes an existing CDN endpoint with the specified endpoint name.",
      method: "DELETE",
      path: P_ENDPOINT,
      operationId: "Endpoints_Delete",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<void> =>
          client.endpointsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_get",
      description: "Gets an existing CDN endpoint with the specified endpoint name.",
      method: "GET",
      path: P_ENDPOINT,
      operationId: "Endpoints_Get",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_update",
      description: "Updates an existing CDN endpoint; only tags and Origin HostHeader are mutable.",
      method: "PATCH",
      path: P_ENDPOINT,
      operationId: "Endpoints_Update",
      inputSchema: endpointSchema.extend({ body: endpointUpdateBodySchema }).strict(),
      handler: (input) =>
        run(
          endpointSchema.extend({ body: endpointUpdateBodySchema }).strict(),
          input,
          async (parsed): Promise<Endpoint> =>
            client.endpointsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "endpoints_create",
      description: "Creates a new CDN endpoint with the specified endpoint name under a profile.",
      method: "PUT",
      path: P_ENDPOINT,
      operationId: "Endpoints_Create",
      inputSchema: endpointSchema.extend({ body: endpointBodySchema }).strict(),
      handler: (input) =>
        run(
          endpointSchema.extend({ body: endpointBodySchema }).strict(),
          input,
          async (parsed): Promise<Endpoint> =>
            client.endpointsCreate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "endpoints_list_resource_usage",
      description: "Checks the quota and usage of geo filters and custom domains under the given endpoint.",
      method: "POST",
      path: P_ENDPOINT_USAGE,
      operationId: "Endpoints_ListResourceUsage",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<PageResult<ResourceUsage>> =>
          client.endpointsListResourceUsage({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "custom_domains_list_by_endpoint",
      description: "Lists all of the existing custom domains within an endpoint.",
      method: "GET",
      path: P_CUSTOM_DOMAINS,
      operationId: "CustomDomains_ListByEndpoint",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<PageResult<CustomDomain>> =>
          client.customDomainsListByEndpoint({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "custom_domains_delete",
      description: "Deletes an existing custom domain within an endpoint.",
      method: "DELETE",
      path: P_CUSTOM_DOMAIN,
      operationId: "CustomDomains_Delete",
      inputSchema: customDomainSchema,
      handler: (input) =>
        run(customDomainSchema, input, async (parsed): Promise<void> =>
          client.customDomainsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            customDomainName: parsed.customDomainName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "custom_domains_get",
      description: "Gets an existing custom domain within an endpoint.",
      method: "GET",
      path: P_CUSTOM_DOMAIN,
      operationId: "CustomDomains_Get",
      inputSchema: customDomainSchema,
      handler: (input) =>
        run(customDomainSchema, input, async (parsed): Promise<CustomDomain> =>
          client.customDomainsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            customDomainName: parsed.customDomainName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "custom_domains_create",
      description: "Creates a new custom domain within an endpoint.",
      method: "PUT",
      path: P_CUSTOM_DOMAIN,
      operationId: "CustomDomains_Create",
      inputSchema: customDomainSchema.extend({ body: customDomainBodySchema }).strict(),
      handler: (input) =>
        run(
          customDomainSchema.extend({ body: customDomainBodySchema }).strict(),
          input,
          async (parsed): Promise<CustomDomain> =>
            client.customDomainsCreate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                customDomainName: parsed.customDomainName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "custom_domains_disable_custom_https",
      description: "Disables HTTPS delivery of the custom domain.",
      method: "POST",
      path: P_CUSTOM_DOMAIN_DISABLE,
      operationId: "CustomDomains_DisableCustomHttps",
      inputSchema: customDomainSchema,
      handler: (input) =>
        run(customDomainSchema, input, async (parsed): Promise<void> =>
          client.customDomainsDisableCustomHttps({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            customDomainName: parsed.customDomainName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "custom_domains_enable_custom_https",
      description: "Enables HTTPS delivery of the custom domain using a CDN managed or user certificate.",
      method: "POST",
      path: P_CUSTOM_DOMAIN_ENABLE,
      operationId: "CustomDomains_EnableCustomHttps",
      inputSchema: customDomainSchema.extend({ body: customDomainHttpsBodySchema.optional() }).strict(),
      handler: (input) =>
        run(
          customDomainSchema.extend({ body: customDomainHttpsBodySchema.optional() }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.customDomainsEnableCustomHttps(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                customDomainName: parsed.customDomainName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as CustomDomainHttpsParameters | undefined
            )
        ),
    },
    {
      name: "endpoints_load_content",
      description: "Pre-loads content into the CDN; available for Verizon profiles.",
      method: "POST",
      path: P_ENDPOINT_LOAD,
      operationId: "Endpoints_LoadContent",
      inputSchema: endpointSchema.extend({ body: loadBodySchema }).strict(),
      handler: (input) =>
        run(
          endpointSchema.extend({ body: loadBodySchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.endpointsLoadContent(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "origins_list_by_endpoint",
      description: "Lists all of the existing origins within an endpoint.",
      method: "GET",
      path: P_ORIGINS,
      operationId: "Origins_ListByEndpoint",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<PageResult<Origin>> =>
          client.originsListByEndpoint({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "origins_get",
      description: "Gets an existing origin within an endpoint.",
      method: "GET",
      path: P_ORIGIN,
      operationId: "Origins_Get",
      inputSchema: originSchema,
      handler: (input) =>
        run(originSchema, input, async (parsed): Promise<Origin> =>
          client.originsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            originName: parsed.originName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "origins_update",
      description: "Updates an existing origin within an endpoint.",
      method: "PATCH",
      path: P_ORIGIN,
      operationId: "Origins_Update",
      inputSchema: originSchema.extend({ body: originUpdateBodySchema }).strict(),
      handler: (input) =>
        run(
          originSchema.extend({ body: originUpdateBodySchema }).strict(),
          input,
          async (parsed): Promise<Origin> =>
            client.originsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                originName: parsed.originName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "endpoints_purge_content",
      description: "Removes content from the CDN.",
      method: "POST",
      path: P_ENDPOINT_PURGE,
      operationId: "Endpoints_PurgeContent",
      inputSchema: endpointSchema.extend({ body: purgeBodySchema }).strict(),
      handler: (input) =>
        run(
          endpointSchema.extend({ body: purgeBodySchema }).strict(),
          input,
          async (parsed): Promise<void> =>
            client.endpointsPurgeContent(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "endpoints_start",
      description: "Starts an existing CDN endpoint that is in a stopped state.",
      method: "POST",
      path: P_ENDPOINT_START,
      operationId: "Endpoints_Start",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsStart({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_stop",
      description: "Stops an existing running CDN endpoint.",
      method: "POST",
      path: P_ENDPOINT_STOP,
      operationId: "Endpoints_Stop",
      inputSchema: endpointSchema,
      handler: (input) =>
        run(endpointSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsStop({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_validate_custom_domain",
      description: "Validates the custom domain mapping against the correct CDN endpoint in DNS.",
      method: "POST",
      path: P_ENDPOINT_VALIDATE,
      operationId: "Endpoints_ValidateCustomDomain",
      inputSchema: endpointSchema.extend({ body: validateCustomDomainBodySchema }).strict(),
      handler: (input) =>
        run(
          endpointSchema.extend({ body: validateCustomDomainBodySchema }).strict(),
          input,
          async (parsed): Promise<ValidateCustomDomainOutput> =>
            client.endpointsValidateCustomDomain(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                profileName: parsed.profileName,
                endpointName: parsed.endpointName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "profiles_generate_sso_uri",
      description: "Generates a dynamic SSO URI used to sign in to the CDN supplemental portal.",
      method: "POST",
      path: P_PROFILE_SSO,
      operationId: "Profiles_GenerateSsoUri",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<SsoUri> =>
          client.profilesGenerateSsoUri({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_list_supported_optimization_types",
      description: "Gets the supported optimization types for the current profile.",
      method: "POST",
      path: P_PROFILE_OPTIMIZATIONS,
      operationId: "Profiles_ListSupportedOptimizationTypes",
      inputSchema: profileSchema,
      handler: (input) =>
        run(profileSchema, input, async (parsed): Promise<SupportedOptimizationTypesListResult> =>
          client.profilesListSupportedOptimizationTypes({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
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
