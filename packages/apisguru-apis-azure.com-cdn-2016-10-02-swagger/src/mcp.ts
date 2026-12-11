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
  type OperationListResult,
  type Origin,
  type OriginListResult,
  type Profile,
  type ProfileListResult,
  type ResourceUsageListResult,
  type SsoUri,
  type SupportedOptimizationTypesResult,
  type ValidateCustomDomainOutput,
} from "./client";
import { assertBoundedInput, isForbiddenKey, redactSecret } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure CDN RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2016-10-02-swagger";
const SERVER_VERSION = "0.0.1";

const CDN_PROVIDER = "/providers/Microsoft.Cdn";
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUPS = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}`;
const PROFILES = `${RESOURCE_GROUPS}/providers/Microsoft.Cdn/profiles`;
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINTS = `${PROFILE}/endpoints`;
const ENDPOINT = `${ENDPOINTS}/{endpointName}`;
const CUSTOM_DOMAINS = `${ENDPOINT}/customDomains`;
const CUSTOM_DOMAIN = `${CUSTOM_DOMAINS}/{customDomainName}`;
const ORIGINS = `${ENDPOINT}/origins`;
const ORIGIN = `${ORIGINS}/{originName}`;

/** Reject control characters so no schema value can inject CRLF headers. */
const noControlChars = (value: string): boolean => !/[\u0000-\u001f\u007f]/.test(value);

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-[a-z0-9]+)?$/i, "Invalid api-version")
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2016-10-02");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .refine(noControlChars, "Control characters are not allowed")
  .describe("Azure Subscription ID that uniquely identifies the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .refine(noControlChars, "Control characters are not allowed")
  .describe("Name of the resource group within the Azure subscription");

const profileNameSchema = z
  .string()
  .min(1)
  .max(260)
  .refine(noControlChars, "Control characters are not allowed")
  .describe("Name of the CDN profile, unique within the resource group");

const endpointNameSchema = z
  .string()
  .min(1)
  .max(260)
  .refine(noControlChars, "Control characters are not allowed")
  .describe("Name of the endpoint under the profile, unique globally");

const customDomainNameSchema = z
  .string()
  .min(1)
  .max(260)
  .refine(noControlChars, "Control characters are not allowed")
  .describe("Name of the custom domain within an endpoint");

const originNameSchema = z
  .string()
  .min(1)
  .max(260)
  .refine(noControlChars, "Control characters are not allowed")
  .describe("Name of the origin, unique within the endpoint");

const baseParamsSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionParamsSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupParamsSchema = subscriptionParamsSchema.extend({
  resourceGroupName: resourceGroupNameSchema,
});

const profileParamsSchema = resourceGroupParamsSchema.extend({ profileName: profileNameSchema });

const endpointParamsSchema = profileParamsSchema.extend({ endpointName: endpointNameSchema });

const customDomainParamsSchema = endpointParamsSchema.extend({ customDomainName: customDomainNameSchema });

const originParamsSchema = endpointParamsSchema.extend({ originName: originNameSchema });

const tagsSchema = z.record(z.string()).describe("ARM resource tags");

const skuNameSchema = z.enum([
  "Standard_Verizon",
  "Premium_Verizon",
  "Custom_Verizon",
  "Standard_Akamai",
  "Standard_ChinaCdn",
]);

const skuSchema = z.object({ name: skuNameSchema.optional() }).strict();

const profilePropertiesSchema = z
  .object({
    provisioningState: z.string().optional(),
    resourceState: z.enum(["Creating", "Active", "Deleting", "Disabled"]).optional(),
  })
  .strict();

const profileBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: profilePropertiesSchema.optional(),
    sku: skuSchema,
  })
  .strict();

const profileUpdateBodySchema = z.object({ tags: tagsSchema }).strict();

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

const geoFilterSchema = z
  .object({
    action: z.enum(["Block", "Allow"]),
    countryCodes: z.array(z.string()),
    relativePath: z.string(),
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
    queryStringCachingBehavior: queryStringCachingBehaviorSchema.optional(),
  })
  .strict();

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

const endpointPropertiesSchema = endpointPropertiesUpdateSchema.extend({
  hostName: z.string().optional(),
  origins: z.array(deepCreatedOriginSchema),
  provisioningState: z.string().optional(),
  resourceState: z.enum(["Creating", "Deleting", "Running", "Starting", "Stopped", "Stopping"]).optional(),
});

const endpointBodySchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    properties: endpointPropertiesSchema.optional(),
  })
  .strict();

const endpointUpdateBodySchema = z
  .object({ properties: endpointPropertiesUpdateSchema.optional(), tags: tagsSchema.optional() })
  .strict();

const customDomainBodySchema = z
  .object({ properties: z.object({ hostName: z.string().min(1) }).strict().optional() })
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

const contentPathSchema = z
  .string()
  .min(1)
  .max(2048)
  .refine(noControlChars, "Control characters are not allowed");

const contentPathsSchema = z
  .object({ contentPaths: z.array(contentPathSchema).max(1000) })
  .strict();

const checkNameAvailabilityBodySchema = z
  .object({ name: z.string().min(1).max(260), type: z.enum(["Microsoft.Cdn/Profiles/Endpoints"]) })
  .strict();

const validateCustomDomainBodySchema = z
  .object({ hostName: z.string().min(1).max(253).refine(noControlChars, "Control characters are not allowed") })
  .strict();

/** Strip `__proto__`, `constructor` and `prototype` keys from untrusted input. */
function stripPolluted(input: unknown): unknown {
  if (Array.isArray(input)) {
    return input.map(stripPolluted);
  }
  if (input !== null && typeof input === "object") {
    const source = input as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      out[key] = stripPolluted(source[key]);
    }
    return out;
  }
  return input;
}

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
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecret(raw, "Bearer");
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
    assertBoundedInput(input);
    parsed = schema.parse(stripPolluted(input));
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
        "Checks the availability of a resource name for resources where the name is globally unique, such as a CDN endpoint (POST /providers/Microsoft.Cdn/checkNameAvailability).",
      method: "POST",
      path: `${CDN_PROVIDER}/checkNameAvailability`,
      operationId: "CheckNameAvailability",
      inputSchema: baseParamsSchema.extend({ body: checkNameAvailabilityBodySchema }),
      handler: (input) =>
        run(
          baseParamsSchema.extend({ body: checkNameAvailabilityBodySchema }),
          input,
          (parsed): Promise<CheckNameAvailabilityOutput> =>
            client.checkNameAvailability({ apiVersion: parsed.apiVersion }, parsed.body)
        ),
    },
    {
      name: "edge_nodes_list",
      description: `Lists all the edge nodes of the CDN service (GET ${CDN_PROVIDER}/edgenodes).`,
      method: "GET",
      path: `${CDN_PROVIDER}/edgenodes`,
      operationId: "EdgeNodes_List",
      inputSchema: baseParamsSchema,
      handler: (input) =>
        run(baseParamsSchema, input, (parsed): Promise<EdgenodeResult> =>
          client.edgeNodesList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_operations",
      description: `Lists all of the available CDN REST API operations (GET ${CDN_PROVIDER}/operations).`,
      method: "GET",
      path: `${CDN_PROVIDER}/operations`,
      operationId: "ListOperations",
      inputSchema: baseParamsSchema,
      handler: (input) =>
        run(baseParamsSchema, input, (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_resource_usage",
      description: `Checks the quota and actual usage of the CDN profiles under a subscription (POST ${SUBSCRIPTIONS}/providers/Microsoft.Cdn/checkResourceUsage).`,
      method: "POST",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.Cdn/checkResourceUsage`,
      operationId: "ListResourceUsage",
      inputSchema: subscriptionParamsSchema,
      handler: (input) =>
        run(subscriptionParamsSchema, input, (parsed): Promise<ResourceUsageListResult> =>
          client.listResourceUsage({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_list",
      description: `Lists all of the CDN profiles within an Azure subscription (GET ${SUBSCRIPTIONS}/providers/Microsoft.Cdn/profiles).`,
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.Cdn/profiles`,
      operationId: "Profiles_List",
      inputSchema: subscriptionParamsSchema,
      handler: (input) =>
        run(subscriptionParamsSchema, input, (parsed): Promise<ProfileListResult> =>
          client.profilesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "profiles_list_by_resource_group",
      description: `Lists all of the CDN profiles within a resource group (GET ${PROFILES}).`,
      method: "GET",
      path: PROFILES,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: resourceGroupParamsSchema,
      handler: (input) =>
        run(resourceGroupParamsSchema, input, (parsed): Promise<ProfileListResult> =>
          client.profilesListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_delete",
      description: `Deletes an existing CDN profile and all of its sub-resources (DELETE ${PROFILE}).`,
      method: "DELETE",
      path: PROFILE,
      operationId: "Profiles_Delete",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(profileParamsSchema, input, (parsed): Promise<void> =>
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
      description: `Gets a CDN profile with the specified profile name (GET ${PROFILE}).`,
      method: "GET",
      path: PROFILE,
      operationId: "Profiles_Get",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(profileParamsSchema, input, (parsed): Promise<Profile> =>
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
      description: `Updates an existing CDN profile (PATCH ${PROFILE}).`,
      method: "PATCH",
      path: PROFILE,
      operationId: "Profiles_Update",
      inputSchema: profileParamsSchema.extend({ body: profileUpdateBodySchema }),
      handler: (input) =>
        run(
          profileParamsSchema.extend({ body: profileUpdateBodySchema }),
          input,
          (parsed): Promise<Profile> =>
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
      description: `Creates a new CDN profile under the specified subscription and resource group (PUT ${PROFILE}).`,
      method: "PUT",
      path: PROFILE,
      operationId: "Profiles_Create",
      inputSchema: profileParamsSchema.extend({ body: profileBodySchema }),
      handler: (input) =>
        run(profileParamsSchema.extend({ body: profileBodySchema }), input, (parsed): Promise<Profile> =>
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
      description: `Checks the quota and actual usage of endpoints under a CDN profile (POST ${PROFILE}/checkResourceUsage).`,
      method: "POST",
      path: `${PROFILE}/checkResourceUsage`,
      operationId: "Profiles_ListResourceUsage",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(profileParamsSchema, input, (parsed): Promise<ResourceUsageListResult> =>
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
      description: `Lists existing CDN endpoints within a profile (GET ${ENDPOINTS}).`,
      method: "GET",
      path: ENDPOINTS,
      operationId: "Endpoints_ListByProfile",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(profileParamsSchema, input, (parsed): Promise<EndpointListResult> =>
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
      description: `Deletes an existing CDN endpoint (DELETE ${ENDPOINT}).`,
      method: "DELETE",
      path: ENDPOINT,
      operationId: "Endpoints_Delete",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(endpointParamsSchema, input, (parsed): Promise<void> =>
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
      description: `Gets an existing CDN endpoint (GET ${ENDPOINT}).`,
      method: "GET",
      path: ENDPOINT,
      operationId: "Endpoints_Get",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(endpointParamsSchema, input, (parsed): Promise<Endpoint> =>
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
      description: `Updates an existing CDN endpoint; only tags and origin host header can be updated (PATCH ${ENDPOINT}).`,
      method: "PATCH",
      path: ENDPOINT,
      operationId: "Endpoints_Update",
      inputSchema: endpointParamsSchema.extend({ body: endpointUpdateBodySchema }),
      handler: (input) =>
        run(
          endpointParamsSchema.extend({ body: endpointUpdateBodySchema }),
          input,
          (parsed): Promise<Endpoint> =>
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
      description: `Creates a new CDN endpoint under a profile (PUT ${ENDPOINT}).`,
      method: "PUT",
      path: ENDPOINT,
      operationId: "Endpoints_Create",
      inputSchema: endpointParamsSchema.extend({ body: endpointBodySchema }),
      handler: (input) =>
        run(endpointParamsSchema.extend({ body: endpointBodySchema }), input, (parsed): Promise<Endpoint> =>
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
      description: `Checks the quota and usage of geo filters and custom domains under an endpoint (POST ${ENDPOINT}/checkResourceUsage).`,
      method: "POST",
      path: `${ENDPOINT}/checkResourceUsage`,
      operationId: "Endpoints_ListResourceUsage",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(endpointParamsSchema, input, (parsed): Promise<ResourceUsageListResult> =>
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
      description: `Lists all of the existing custom domains within an endpoint (GET ${CUSTOM_DOMAINS}).`,
      method: "GET",
      path: CUSTOM_DOMAINS,
      operationId: "CustomDomains_ListByEndpoint",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(endpointParamsSchema, input, (parsed): Promise<CustomDomainListResult> =>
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
      description: `Deletes an existing custom domain within an endpoint (DELETE ${CUSTOM_DOMAIN}).`,
      method: "DELETE",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Delete",
      inputSchema: customDomainParamsSchema,
      handler: (input) =>
        run(customDomainParamsSchema, input, (parsed): Promise<CustomDomain | undefined> =>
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
      description: `Gets an existing custom domain within an endpoint (GET ${CUSTOM_DOMAIN}).`,
      method: "GET",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Get",
      inputSchema: customDomainParamsSchema,
      handler: (input) =>
        run(customDomainParamsSchema, input, (parsed): Promise<CustomDomain> =>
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
      description: `Creates a new custom domain within an endpoint (PUT ${CUSTOM_DOMAIN}).`,
      method: "PUT",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Create",
      inputSchema: customDomainParamsSchema.extend({ body: customDomainBodySchema }),
      handler: (input) =>
        run(
          customDomainParamsSchema.extend({ body: customDomainBodySchema }),
          input,
          (parsed): Promise<CustomDomain> =>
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
      description: `Disables HTTPS delivery of the custom domain (POST ${CUSTOM_DOMAIN}/disableCustomHttps).`,
      method: "POST",
      path: `${CUSTOM_DOMAIN}/disableCustomHttps`,
      operationId: "CustomDomains_DisableCustomHttps",
      inputSchema: customDomainParamsSchema,
      handler: (input) =>
        run(customDomainParamsSchema, input, (parsed): Promise<CustomDomain | undefined> =>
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
      description: `Enables HTTPS delivery of the custom domain (POST ${CUSTOM_DOMAIN}/enableCustomHttps).`,
      method: "POST",
      path: `${CUSTOM_DOMAIN}/enableCustomHttps`,
      operationId: "CustomDomains_EnableCustomHttps",
      inputSchema: customDomainParamsSchema,
      handler: (input) =>
        run(customDomainParamsSchema, input, (parsed): Promise<CustomDomain | undefined> =>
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
      description: `Pre-loads content into the CDN, available for Verizon profiles (POST ${ENDPOINT}/load).`,
      method: "POST",
      path: `${ENDPOINT}/load`,
      operationId: "Endpoints_LoadContent",
      inputSchema: endpointParamsSchema.extend({ body: contentPathsSchema }),
      handler: (input) =>
        run(endpointParamsSchema.extend({ body: contentPathsSchema }), input, (parsed): Promise<void> =>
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
      description: `Lists all of the existing origins within an endpoint (GET ${ORIGINS}).`,
      method: "GET",
      path: ORIGINS,
      operationId: "Origins_ListByEndpoint",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(endpointParamsSchema, input, (parsed): Promise<OriginListResult> =>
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
      description: `Gets an existing origin within an endpoint (GET ${ORIGIN}).`,
      method: "GET",
      path: ORIGIN,
      operationId: "Origins_Get",
      inputSchema: originParamsSchema,
      handler: (input) =>
        run(originParamsSchema, input, (parsed): Promise<Origin> =>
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
      description: `Updates an existing origin within an endpoint (PATCH ${ORIGIN}).`,
      method: "PATCH",
      path: ORIGIN,
      operationId: "Origins_Update",
      inputSchema: originParamsSchema.extend({ body: originUpdateBodySchema }),
      handler: (input) =>
        run(
          originParamsSchema.extend({ body: originUpdateBodySchema }),
          input,
          (parsed): Promise<Origin> =>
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
      description: `Removes content from the CDN (POST ${ENDPOINT}/purge).`,
      method: "POST",
      path: `${ENDPOINT}/purge`,
      operationId: "Endpoints_PurgeContent",
      inputSchema: endpointParamsSchema.extend({ body: contentPathsSchema }),
      handler: (input) =>
        run(endpointParamsSchema.extend({ body: contentPathsSchema }), input, (parsed): Promise<void> =>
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
      description: `Starts an existing CDN endpoint that is in a stopped state (POST ${ENDPOINT}/start).`,
      method: "POST",
      path: `${ENDPOINT}/start`,
      operationId: "Endpoints_Start",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(endpointParamsSchema, input, (parsed): Promise<Endpoint | undefined> =>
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
      description: `Stops an existing running CDN endpoint (POST ${ENDPOINT}/stop).`,
      method: "POST",
      path: `${ENDPOINT}/stop`,
      operationId: "Endpoints_Stop",
      inputSchema: endpointParamsSchema,
      handler: (input) =>
        run(endpointParamsSchema, input, (parsed): Promise<Endpoint | undefined> =>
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
      description: `Validates the custom domain mapping against the CDN endpoint in DNS (POST ${ENDPOINT}/validateCustomDomain).`,
      method: "POST",
      path: `${ENDPOINT}/validateCustomDomain`,
      operationId: "Endpoints_ValidateCustomDomain",
      inputSchema: endpointParamsSchema.extend({ body: validateCustomDomainBodySchema }),
      handler: (input) =>
        run(
          endpointParamsSchema.extend({ body: validateCustomDomainBodySchema }),
          input,
          (parsed): Promise<ValidateCustomDomainOutput> =>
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
      description: `Generates the dynamic SSO URI used to sign in to the CDN supplemental portal (POST ${PROFILE}/generateSsoUri).`,
      method: "POST",
      path: `${PROFILE}/generateSsoUri`,
      operationId: "Profiles_GenerateSsoUri",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(profileParamsSchema, input, (parsed): Promise<SsoUri> =>
          client.profilesGenerateSsoUri({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            profileName: parsed.profileName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "profiles_get_supported_optimization_types",
      description: `Gets the supported optimization types for the current profile (POST ${PROFILE}/getSupportedOptimizationTypes).`,
      method: "POST",
      path: `${PROFILE}/getSupportedOptimizationTypes`,
      operationId: "Profiles_GetSupportedOptimizationTypes",
      inputSchema: profileParamsSchema,
      handler: (input) =>
        run(profileParamsSchema, input, (parsed): Promise<SupportedOptimizationTypesResult> =>
          client.profilesGetSupportedOptimizationTypes({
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
