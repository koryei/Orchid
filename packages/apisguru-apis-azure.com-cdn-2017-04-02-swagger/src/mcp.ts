import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityOutput,
  type ClientOptions,
  type CustomDomain,
  type CustomDomainListResult,
  type EdgenodeResult,
  type Endpoint,
  type EndpointListResult,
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

/** Semantic MCP server exposing every operation of the Azure CDN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2017-04-02-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP_PATH = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}`;
const PROFILES_PATH = `${RESOURCE_GROUP_PATH}/providers/Microsoft.Cdn/profiles`;
const PROFILE_PATH = `${PROFILES_PATH}/{profileName}`;
const ENDPOINTS_PATH = `${PROFILE_PATH}/endpoints`;
const ENDPOINT_PATH = `${ENDPOINTS_PATH}/{endpointName}`;
const CUSTOM_DOMAINS_PATH = `${ENDPOINT_PATH}/customDomains`;
const CUSTOM_DOMAIN_PATH = `${CUSTOM_DOMAINS_PATH}/{customDomainName}`;
const ORIGINS_PATH = `${ENDPOINT_PATH}/origins`;
const ORIGIN_PATH = `${ORIGINS_PATH}/{originName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-02");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure Subscription ID that scopes the request");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the Resource group within the Azure subscription");

const profileNameSchema = z
  .string()
  .min(1)
  .describe("Name of the CDN profile which is unique within the resource group");

const endpointNameSchema = z
  .string()
  .min(1)
  .describe("Name of the endpoint under the profile which is unique globally");

const customDomainNameSchema = z
  .string()
  .min(1)
  .describe("Name of the custom domain within an endpoint");

const originNameSchema = z
  .string()
  .min(1)
  .describe("Name of the origin which is unique within the endpoint");

const tagsSchema = z.record(z.string()).describe("Resource tags");

const skuSchema = z
  .object({
    name: z
      .enum(["Standard_Verizon", "Premium_Verizon", "Custom_Verizon", "Standard_Akamai", "Standard_ChinaCdn"])
      .optional()
      .describe("Name of the pricing tier"),
  })
  .strict()
  .describe("The pricing tier of the CDN profile");

const profileBodySchema = z
  .object({
    location: z.string().describe("Resource location"),
    tags: tagsSchema.optional(),
    sku: skuSchema,
  })
  .strict()
  .describe("CDN profile payload");

const profileUpdateBodySchema = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Profile properties needed to update an existing profile");

const cidrSchema = z
  .object({
    baseIpAddress: z.string().optional().describe("IP address itself"),
    prefixLength: z.number().int().optional().describe("The length of the prefix of the ip address"),
  })
  .strict();

const ipAddressGroupSchema = z
  .object({
    deliveryRegion: z.string().optional().describe("The delivery region of the ip address group"),
    ipv4Addresses: z.array(cidrSchema).optional().describe("The list of ip v4 addresses"),
    ipv6Addresses: z.array(cidrSchema).optional().describe("The list of ip v6 addresses"),
  })
  .strict();

const deepCreatedOriginSchema = z
  .object({
    name: z.string().min(1).describe("Origin name"),
    properties: z
      .object({
        hostName: z.string().min(1).describe("The address of the origin"),
        httpPort: z.number().int().min(1).max(65535).optional().describe("The value of the HTTP port"),
        httpsPort: z.number().int().min(1).max(65535).optional().describe("The value of the HTTPS port"),
      })
      .strict()
      .optional(),
  })
  .strict();

const geoFilterSchema = z
  .object({
    relativePath: z.string().describe("Relative path applicable to geo filter"),
    action: z.enum(["Block", "Allow"]).describe("Action of the geo filter"),
    countryCodes: z.array(z.string()).describe("Two letter country codes defining user country access"),
  })
  .strict();

const endpointPropertiesUpdateSchema = z
  .object({
    contentTypesToCompress: z.array(z.string()).optional().describe("Content types on which compression applies"),
    geoFilters: z.array(geoFilterSchema).optional().describe("Rules defining the user's geo access"),
    isCompressionEnabled: z.boolean().optional().describe("Whether content compression is enabled"),
    isHttpAllowed: z.boolean().optional().describe("Whether HTTP traffic is allowed"),
    isHttpsAllowed: z.boolean().optional().describe("Whether HTTPS traffic is allowed"),
    optimizationType: z
      .enum([
        "GeneralWebDelivery",
        "GeneralMediaStreaming",
        "VideoOnDemandMediaStreaming",
        "LargeFileDownload",
        "DynamicSiteAcceleration",
      ])
      .optional()
      .describe("Scenario this endpoint optimizes for"),
    originHostHeader: z.string().optional().describe("Host header value sent to the origin"),
    originPath: z.string().optional().describe("Directory path on the origin"),
    probePath: z.string().optional().describe("Path to a file hosted on the origin"),
    queryStringCachingBehavior: z
      .enum(["IgnoreQueryString", "BypassCaching", "UseQueryString", "NotSet"])
      .optional()
      .describe("How the CDN caches requests that include query strings"),
  })
  .strict();

const endpointBodySchema = z
  .object({
    location: z.string().describe("Resource location"),
    tags: tagsSchema.optional(),
    properties: endpointPropertiesUpdateSchema
      .extend({
        origins: z.array(deepCreatedOriginSchema).describe("The source of the content being delivered via CDN"),
      })
      .optional(),
  })
  .strict()
  .describe("CDN endpoint payload");

const endpointUpdateBodySchema = z
  .object({ tags: tagsSchema.optional(), properties: endpointPropertiesUpdateSchema.optional() })
  .strict()
  .describe("Endpoint update properties");

const contentPathsSchema = z
  .array(z.string())
  .describe("Paths to the content, either full URLs or wildcarded directories");

const contentPathsBodySchema = z.object({ contentPaths: contentPathsSchema }).strict();

const originUpdateBodySchema = z
  .object({
    properties: z
      .object({
        hostName: z.string().optional().describe("The address of the origin"),
        httpPort: z.number().int().min(1).max(65535).optional().describe("The value of the HTTP port"),
        httpsPort: z.number().int().min(1).max(65535).optional().describe("The value of the HTTPS port"),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Origin properties needed for origin update");

const customDomainBodySchema = z
  .object({
    properties: z
      .object({
        hostName: z.string().min(1).describe("The host name of the custom domain. Must be a domain name."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("The customDomain JSON object required for custom domain creation");

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = subscriptionSchema.extend({ resourceGroupName: resourceGroupNameSchema }).strict();

const profileInputSchema = resourceGroupSchema.extend({ profileName: profileNameSchema }).strict();

const endpointInputSchema = profileInputSchema.extend({ endpointName: endpointNameSchema }).strict();

const customDomainInputSchema = endpointInputSchema.extend({ customDomainName: customDomainNameSchema }).strict();

const originInputSchema = endpointInputSchema.extend({ originName: originNameSchema }).strict();

const apiVersionOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();

const checkNameAvailabilitySchema = apiVersionOnlySchema
  .extend({
    body: z
      .object({
        name: z.string().describe("The resource name to validate"),
        type: z.enum(["Microsoft.Cdn/Profiles/Endpoints"]).describe("Type of CDN resource"),
      })
      .strict()
      .describe("Input to check"),
  })
  .strict();

const validateProbeSchema = subscriptionSchema
  .extend({
    body: z.object({ probeURL: z.string().describe("The probe URL to validate") }).strict().describe("Input to check"),
  })
  .strict();

const profilesUpdateSchema = profileInputSchema.extend({ body: profileUpdateBodySchema }).strict();
const profilesCreateSchema = profileInputSchema.extend({ body: profileBodySchema }).strict();
const endpointsUpdateSchema = endpointInputSchema.extend({ body: endpointUpdateBodySchema }).strict();
const endpointsCreateSchema = endpointInputSchema.extend({ body: endpointBodySchema }).strict();
const customDomainsCreateSchema = customDomainInputSchema.extend({ body: customDomainBodySchema }).strict();
const originsUpdateSchema = originInputSchema.extend({ body: originUpdateBodySchema }).strict();
const contentBodyInputSchema = endpointInputSchema.extend({ body: contentPathsBodySchema }).strict();
const validateCustomDomainSchema = endpointInputSchema
  .extend({
    body: z.object({ hostName: z.string().min(1).describe("The host name of the custom domain") }).strict(),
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
      description:
        "Check the availability of a resource name. This is needed for resources where name is globally unique, " +
        "such as a CDN endpoint.",
      method: "POST",
      path: "/providers/Microsoft.Cdn/checkNameAvailability",
      operationId: "CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityOutput> =>
          client.checkNameAvailability({ body: parsed.body, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "edge_nodes_list",
      description:
        "Edgenodes are the global Point of Presence (POP) locations used to deliver CDN content to end users.",
      method: "GET",
      path: "/providers/Microsoft.Cdn/edgenodes",
      operationId: "EdgeNodes_List",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(apiVersionOnlySchema, input, async (parsed): Promise<EdgenodeResult> =>
          client.edgeNodesList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "operations_list",
      description: "Lists all of the available CDN REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.Cdn/operations",
      operationId: "Operations_List",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(apiVersionOnlySchema, input, async (parsed): Promise<OperationsListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "resource_usage_list",
      description: "Check the quota and actual usage of the CDN profiles under the given subscription.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Cdn/checkResourceUsage`,
      operationId: "ResourceUsage_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ResourceUsageListResult> =>
          client.resourceUsageList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_list",
      description: "Lists all of the CDN profiles within an Azure subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Cdn/profiles`,
      operationId: "Profiles_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<ProfileListResult> =>
          client.profilesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "validate_probe",
      description:
        "Check if the probe path is a valid path and the file can be accessed. Probe path is the path to a file " +
        "hosted on the origin server to help accelerate the delivery of dynamic content via the CDN endpoint.",
      method: "POST",
      path: `${SUBSCRIPTION_PATH}/providers/Microsoft.Cdn/validateProbe`,
      operationId: "ValidateProbe",
      inputSchema: validateProbeSchema,
      handler: (input) =>
        run(validateProbeSchema, input, async (parsed): Promise<ValidateProbeOutput> =>
          client.validateProbe({
            subscriptionId: parsed.subscriptionId,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description: "Lists all of the CDN profiles within a resource group.",
      method: "GET",
      path: PROFILES_PATH,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<ProfileListResult> =>
          client.profilesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_delete",
      description:
        "Deletes an existing CDN profile with the specified parameters. Deleting a profile will result in the " +
        "deletion of all of the sub-resources including endpoints, origins and custom domains.",
      method: "DELETE",
      path: PROFILE_PATH,
      operationId: "Profiles_Delete",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<void> =>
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
      description:
        "Gets a CDN profile with the specified profile name under the specified subscription and resource group.",
      method: "GET",
      path: PROFILE_PATH,
      operationId: "Profiles_Get",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<Profile> =>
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
      description:
        "Updates an existing CDN profile with the specified profile name under the specified subscription and " +
        "resource group.",
      method: "PATCH",
      path: PROFILE_PATH,
      operationId: "Profiles_Update",
      inputSchema: profilesUpdateSchema,
      handler: (input) =>
        run(profilesUpdateSchema, input, async (parsed): Promise<Profile> =>
          client.profilesUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_create",
      description:
        "Creates a new CDN profile with a profile name under the specified subscription and resource group.",
      method: "PUT",
      path: PROFILE_PATH,
      operationId: "Profiles_Create",
      inputSchema: profilesCreateSchema,
      handler: (input) =>
        run(profilesCreateSchema, input, async (parsed): Promise<Profile> =>
          client.profilesCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_list_resource_usage",
      description: "Checks the quota and actual usage of endpoints under the given CDN profile.",
      method: "POST",
      path: `${PROFILE_PATH}/checkResourceUsage`,
      operationId: "Profiles_ListResourceUsage",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<ResourceUsageListResult> =>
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
      description: "Lists existing CDN endpoints.",
      method: "GET",
      path: ENDPOINTS_PATH,
      operationId: "Endpoints_ListByProfile",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<EndpointListResult> =>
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
      description:
        "Deletes an existing CDN endpoint with the specified endpoint name under the specified subscription, " +
        "resource group and profile.",
      method: "DELETE",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Delete",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<void> =>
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
      description:
        "Gets an existing CDN endpoint with the specified endpoint name under the specified subscription, " +
        "resource group and profile.",
      method: "GET",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Get",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<Endpoint> =>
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
      description:
        "Updates an existing CDN endpoint. Only tags and Origin HostHeader can be updated after creating an " +
        "endpoint. To update origins use the Update Origin operation; to update custom domains use the Update " +
        "Custom Domain operation.",
      method: "PATCH",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Update",
      inputSchema: endpointsUpdateSchema,
      handler: (input) =>
        run(endpointsUpdateSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_create",
      description:
        "Creates a new CDN endpoint with the specified endpoint name under the specified subscription, resource " +
        "group and profile.",
      method: "PUT",
      path: ENDPOINT_PATH,
      operationId: "Endpoints_Create",
      inputSchema: endpointsCreateSchema,
      handler: (input) =>
        run(endpointsCreateSchema, input, async (parsed): Promise<Endpoint> =>
          client.endpointsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_list_resource_usage",
      description: "Checks the quota and usage of geo filters and custom domains under the given endpoint.",
      method: "POST",
      path: `${ENDPOINT_PATH}/checkResourceUsage`,
      operationId: "Endpoints_ListResourceUsage",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<ResourceUsageListResult> =>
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
      path: CUSTOM_DOMAINS_PATH,
      operationId: "CustomDomains_ListByEndpoint",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<CustomDomainListResult> =>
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
      path: CUSTOM_DOMAIN_PATH,
      operationId: "CustomDomains_Delete",
      inputSchema: customDomainInputSchema,
      handler: (input) =>
        run(customDomainInputSchema, input, async (parsed): Promise<CustomDomain | undefined> =>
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
      path: CUSTOM_DOMAIN_PATH,
      operationId: "CustomDomains_Get",
      inputSchema: customDomainInputSchema,
      handler: (input) =>
        run(customDomainInputSchema, input, async (parsed): Promise<CustomDomain> =>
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
      path: CUSTOM_DOMAIN_PATH,
      operationId: "CustomDomains_Create",
      inputSchema: customDomainsCreateSchema,
      handler: (input) =>
        run(customDomainsCreateSchema, input, async (parsed): Promise<CustomDomain> =>
          client.customDomainsCreate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            customDomainName: parsed.customDomainName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "custom_domains_disable_custom_https",
      description: "Disable https delivery of the custom domain.",
      method: "POST",
      path: `${CUSTOM_DOMAIN_PATH}/disableCustomHttps`,
      operationId: "CustomDomains_DisableCustomHttps",
      inputSchema: customDomainInputSchema,
      handler: (input) =>
        run(customDomainInputSchema, input, async (parsed): Promise<CustomDomain | undefined> =>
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
      description: "Enable https delivery of the custom domain.",
      method: "POST",
      path: `${CUSTOM_DOMAIN_PATH}/enableCustomHttps`,
      operationId: "CustomDomains_EnableCustomHttps",
      inputSchema: customDomainInputSchema,
      handler: (input) =>
        run(customDomainInputSchema, input, async (parsed): Promise<CustomDomain | undefined> =>
          client.customDomainsEnableCustomHttps({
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
      name: "endpoints_load_content",
      description: "Pre-loads a content to CDN. Available for Verizon Profiles.",
      method: "POST",
      path: `${ENDPOINT_PATH}/load`,
      operationId: "Endpoints_LoadContent",
      inputSchema: contentBodyInputSchema,
      handler: (input) =>
        run(contentBodyInputSchema, input, async (parsed): Promise<void> =>
          client.endpointsLoadContent({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "origins_list_by_endpoint",
      description: "Lists all of the existing origins within an endpoint.",
      method: "GET",
      path: ORIGINS_PATH,
      operationId: "Origins_ListByEndpoint",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<OriginListResult> =>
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
      path: ORIGIN_PATH,
      operationId: "Origins_Get",
      inputSchema: originInputSchema,
      handler: (input) =>
        run(originInputSchema, input, async (parsed): Promise<Origin> =>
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
      path: ORIGIN_PATH,
      operationId: "Origins_Update",
      inputSchema: originsUpdateSchema,
      handler: (input) =>
        run(originsUpdateSchema, input, async (parsed): Promise<Origin> =>
          client.originsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            originName: parsed.originName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_purge_content",
      description: "Removes a content from CDN.",
      method: "POST",
      path: `${ENDPOINT_PATH}/purge`,
      operationId: "Endpoints_PurgeContent",
      inputSchema: contentBodyInputSchema,
      handler: (input) =>
        run(contentBodyInputSchema, input, async (parsed): Promise<void> =>
          client.endpointsPurgeContent({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "endpoints_start",
      description: "Starts an existing CDN endpoint that is on a stopped state.",
      method: "POST",
      path: `${ENDPOINT_PATH}/start`,
      operationId: "Endpoints_Start",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<Endpoint> =>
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
      path: `${ENDPOINT_PATH}/stop`,
      operationId: "Endpoints_Stop",
      inputSchema: endpointInputSchema,
      handler: (input) =>
        run(endpointInputSchema, input, async (parsed): Promise<Endpoint> =>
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
      description: "Validates the custom domain mapping to ensure it maps to the correct CDN endpoint in DNS.",
      method: "POST",
      path: `${ENDPOINT_PATH}/validateCustomDomain`,
      operationId: "Endpoints_ValidateCustomDomain",
      inputSchema: validateCustomDomainSchema,
      handler: (input) =>
        run(validateCustomDomainSchema, input, async (parsed): Promise<ValidateCustomDomainOutput> =>
          client.endpointsValidateCustomDomain({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            endpointName: parsed.endpointName,
            body: parsed.body,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_generate_sso_uri",
      description:
        "Generates a dynamic SSO URI used to sign in to the CDN supplemental portal. The SSO URI changes " +
        "approximately every 10 minutes.",
      method: "POST",
      path: `${PROFILE_PATH}/generateSsoUri`,
      operationId: "Profiles_GenerateSsoUri",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<SsoUri> =>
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
      description:
        "Gets the supported optimization types for the current profile. A user can create an endpoint with an " +
        "optimization type from the listed values.",
      method: "POST",
      path: `${PROFILE_PATH}/getSupportedOptimizationTypes`,
      operationId: "Profiles_ListSupportedOptimizationTypes",
      inputSchema: profileInputSchema,
      handler: (input) =>
        run(profileInputSchema, input, async (parsed): Promise<SupportedOptimizationTypesListResult> =>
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
