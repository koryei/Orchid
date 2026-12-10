import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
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

/** Maximum accepted length of a single scalar input field. */
const MAX_FIELD_LENGTH = 256;
/** Maximum accepted number of items in an input array. */
const MAX_ARRAY_LENGTH = 1_000;
/** Maximum accepted nesting depth of an MCP tool input document. */
const MAX_INPUT_DEPTH = 8;
/** Maximum accepted serialized size of an MCP tool input document. */
const MAX_INPUT_LENGTH = 1_048_576;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Rejects control characters (CRLF, NUL, ...) anywhere in a string. */
const CLEAN_TEXT_PATTERN = /^[^\u0000-\u001f\u007f]*$/u;
/** Rejects traversal sequences, separators and control characters in a path segment. */
const SAFE_SEGMENT_PATTERN = /^(?!.*(?:\.\.|%2e|%2f|%5c))[^/\\\u0000-\u001f\u007f]+$/i;

/** A bounded string that cannot smuggle control characters. */
const safeText = (max: number = MAX_FIELD_LENGTH): z.ZodString =>
  z
    .string()
    .max(max)
    .regex(CLEAN_TEXT_PATTERN, "Must not contain control characters");

/** A bounded identifier that cannot escape its URL path segment. */
const pathSegmentField = (description: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(MAX_FIELD_LENGTH)
    .regex(SAFE_SEGMENT_PATTERN, "Must not contain path traversal sequences")
    .describe(description);

const apiVersionField = z
  .string()
  .min(1)
  .max(64)
  .regex(CLEAN_TEXT_PATTERN, "Must not contain control characters")
  .optional()
  .describe("Version of the API to use with the client request, e.g. 2017-10-12");

const subscriptionIdField = pathSegmentField("Azure Subscription ID.");

const resourceGroupNameField = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+$/)
  .describe("Name of the Resource group within the Azure subscription.");

const profileNameField = pathSegmentField(
  "Name of the CDN profile which is unique within the resource group."
);

const endpointNameField = pathSegmentField(
  "Name of the endpoint under the profile which is unique globally."
);

const originNameField = pathSegmentField("Name of the origin which is unique within the endpoint.");

const customDomainNameField = pathSegmentField("Name of the custom domain within an endpoint.");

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

/** A string-keyed map that refuses prototype-polluting keys. */
const safeRecord = z
  .record(safeText())
  .refine(
    (record) => Object.keys(record).every((key) => !DANGEROUS_KEYS.has(key)),
    "Must not contain prototype-polluting keys"
  );

const checkNameAvailabilityBodySchema = z
  .object({
    name: safeText().min(1).describe("The resource name to validate."),
    type: z.enum(["Microsoft.Cdn/Profiles/Endpoints"]).describe("Type of CDN resource."),
  })
  .strict();

const validateProbeBodySchema = z
  .object({ probeURL: safeText(2048).min(1).describe("The probe URL to validate.") })
  .strict();

const validateCustomDomainBodySchema = z
  .object({ hostName: safeText().min(1).describe("The host name of the custom domain.") })
  .strict();

const contentPathsSchema = z
  .array(safeText(1024).min(1))
  .min(1)
  .max(MAX_ARRAY_LENGTH)
  .describe("The path to the content, e.g. /pictures/city.png or /pictures/*.");

const loadBodySchema = z.object({ contentPaths: contentPathsSchema }).strict();
const purgeBodySchema = z.object({ contentPaths: contentPathsSchema }).strict();

const profileUpdateBodySchema = z
  .object({ tags: safeRecord.optional().describe("Profile tags") })
  .strict();

const profileBodySchema = z
  .object({
    location: safeText().min(1).describe("Resource location."),
    tags: safeRecord.optional(),
    sku: z.object({ name: skuNameSchema.optional() }).strict().describe("The pricing tier of the profile."),
    properties: z
      .object({
        provisioningState: safeText().optional(),
        resourceState: z.enum(["Creating", "Active", "Deleting", "Disabled"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const geoFilterSchema = z
  .object({
    relativePath: safeText().min(1),
    action: z.enum(["Block", "Allow"]),
    countryCodes: z.array(z.string().length(2)).max(MAX_ARRAY_LENGTH),
  })
  .strict();

const endpointPropertiesUpdateSchema = z
  .object({
    contentTypesToCompress: z.array(safeText()).max(MAX_ARRAY_LENGTH).optional(),
    geoFilters: z.array(geoFilterSchema).max(MAX_ARRAY_LENGTH).optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    optimizationType: optimizationTypeSchema.optional(),
    originHostHeader: safeText().optional(),
    originPath: safeText().optional(),
    probePath: safeText().optional(),
    queryStringCachingBehavior: queryStringCachingBehaviorSchema.optional(),
  })
  .strict();

const endpointUpdateBodySchema = z
  .object({
    properties: endpointPropertiesUpdateSchema.optional(),
    tags: safeRecord.optional(),
  })
  .strict();

const deepCreatedOriginSchema = z
  .object({
    name: safeText().min(1).describe("Origin name"),
    properties: z
      .object({
        hostName: safeText().min(1).describe("The address of the origin."),
        httpPort: z.number().int().min(1).max(65535).optional(),
        httpsPort: z.number().int().min(1).max(65535).optional(),
      })
      .strict(),
  })
  .strict();

const endpointBodySchema = z
  .object({
    location: safeText().min(1).describe("Resource location."),
    tags: safeRecord.optional(),
    properties: endpointPropertiesUpdateSchema
      .extend({
        origins: z
          .array(deepCreatedOriginSchema)
          .min(1)
          .max(MAX_ARRAY_LENGTH)
          .describe("The source of the content."),
      })
      .strict(),
  })
  .strict();

const originUpdateBodySchema = z
  .object({
    properties: z
      .object({
        hostName: safeText().min(1).optional(),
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
      .object({ hostName: safeText().min(1).describe("The host name of the custom domain.") })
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
    subscriptionId: safeText().min(1),
    resourceGroupName: safeText().min(1),
    vaultName: safeText().min(1),
    secretName: safeText().min(1),
    secretVersion: safeText().min(1),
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

/** Reject inputs nested deeper than {@link MAX_INPUT_DEPTH} before Zod walks them. */
function exceedsDepth(value: unknown, limit: number, depth = 0): boolean {
  if (depth > limit) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => exceedsDepth(item, limit, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).some((item) => exceedsDepth(item, limit, depth + 1));
  }
  return false;
}

/**
 * Cheap pre-validation guard: refuse oversized, over-nested or
 * prototype-polluting tool inputs before the Zod schema runs.
 */
export function inspectInput(input: unknown): { ok: true } | { ok: false; reason: string } {
  if (input === undefined || input === null) {
    return { ok: true };
  }
  if (typeof input !== "object") {
    return { ok: false, reason: "Input must be an object" };
  }
  if (exceedsDepth(input, MAX_INPUT_DEPTH)) {
    return { ok: false, reason: "Input nesting too deep" };
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return { ok: false, reason: "Input is not serializable" };
  }
  if (serialized.length > MAX_INPUT_LENGTH) {
    return { ok: false, reason: "Input exceeds the maximum accepted size" };
  }
  if (serialized.includes('"__proto__"') || serialized.includes('"constructor"')) {
    return { ok: false, reason: "Input contains prototype-polluting keys" };
  }
  return { ok: true };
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
  const message = redactSecrets(raw);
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
  const inspected = inspectInput(input);
  if (!inspected.ok) {
    return { content: [{ type: "text", text: `Invalid input: ${inspected.reason}` }], isError: true };
  }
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
}

/** Bind a declarative tool definition to an executable handler. */
function defineTool<Schema extends z.ZodTypeAny>(
  definition: ToolDefinition<Schema>,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...definition,
    handler: (input: unknown) => run(definition.inputSchema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const checkNameBody = providerOnlySchema.extend({ body: checkNameAvailabilityBodySchema }).strict();
  const checkNameSubBody = subscriptionSchema.extend({ body: checkNameAvailabilityBodySchema }).strict();
  const probeBody = subscriptionSchema.extend({ body: validateProbeBodySchema }).strict();
  const profileUpdateBody = profileSchema.extend({ body: profileUpdateBodySchema }).strict();
  const profileCreateBody = profileSchema.extend({ body: profileBodySchema }).strict();
  const endpointUpdateBody = endpointSchema.extend({ body: endpointUpdateBodySchema }).strict();
  const endpointCreateBody = endpointSchema.extend({ body: endpointBodySchema }).strict();
  const originUpdateBody = originSchema.extend({ body: originUpdateBodySchema }).strict();
  const customDomainCreateBody = customDomainSchema.extend({ body: customDomainBodySchema }).strict();
  const customDomainHttpsBody = customDomainSchema
    .extend({ body: customDomainHttpsBodySchema.optional() })
    .strict();
  const loadBody = endpointSchema.extend({ body: loadBodySchema }).strict();
  const purgeBody = endpointSchema.extend({ body: purgeBodySchema }).strict();
  const validateDomainBody = endpointSchema.extend({ body: validateCustomDomainBodySchema }).strict();

  return [
    defineTool(
      {
        name: "check_name_availability",
        description: "Checks the availability of a globally unique CDN resource name.",
        method: "POST",
        path: P_CHECK_NAME,
        operationId: "CheckNameAvailability",
        inputSchema: checkNameBody,
      },
      async (parsed): Promise<CheckNameAvailabilityOutput> =>
        client.checkNameAvailability(parsed.body, { apiVersion: parsed.apiVersion })
    ),
    defineTool(
      {
        name: "edge_nodes_list",
        description: "Lists the global points of presence used to deliver CDN content.",
        method: "GET",
        path: P_EDGE_NODES,
        operationId: "EdgeNodes_List",
        inputSchema: providerOnlySchema,
      },
      async (parsed): Promise<PageResult<EdgeNode>> => client.edgeNodesList({ apiVersion: parsed.apiVersion })
    ),
    defineTool(
      {
        name: "operations_list",
        description: "Lists all of the available CDN REST API operations.",
        method: "GET",
        path: P_OPERATIONS,
        operationId: "Operations_List",
        inputSchema: providerOnlySchema,
      },
      async (parsed): Promise<PageResult<Operation>> => client.operationsList({ apiVersion: parsed.apiVersion })
    ),
    defineTool(
      {
        name: "check_name_availability_with_subscription",
        description:
          "Checks the availability of a globally unique CDN resource name within a subscription.",
        method: "POST",
        path: P_SUB_CHECK_NAME,
        operationId: "CheckNameAvailabilityWithSubscription",
        inputSchema: checkNameSubBody,
      },
      async (parsed): Promise<CheckNameAvailabilityOutput> =>
        client.checkNameAvailabilityWithSubscription(
          { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
          parsed.body
        )
    ),
    defineTool(
      {
        name: "resource_usage_list",
        description: "Checks the quota and actual usage of the CDN profiles under a subscription.",
        method: "POST",
        path: P_SUB_USAGE,
        operationId: "ResourceUsage_List",
        inputSchema: subscriptionSchema,
      },
      async (parsed): Promise<PageResult<ResourceUsage>> =>
        client.resourceUsageList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
    ),
    defineTool(
      {
        name: "profiles_list",
        description: "Lists all of the CDN profiles within an Azure subscription.",
        method: "GET",
        path: P_SUB_PROFILES,
        operationId: "Profiles_List",
        inputSchema: subscriptionSchema,
      },
      async (parsed): Promise<PageResult<Profile>> =>
        client.profilesList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
    ),
    defineTool(
      {
        name: "validate_probe",
        description: "Checks whether a probe path is valid and the file can be accessed.",
        method: "POST",
        path: P_SUB_VALIDATE_PROBE,
        operationId: "ValidateProbe",
        inputSchema: probeBody,
      },
      async (parsed): Promise<ValidateProbeOutput> =>
        client.validateProbe(
          { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
          parsed.body
        )
    ),
    defineTool(
      {
        name: "profiles_list_by_resource_group",
        description: "Lists all of the CDN profiles within a resource group.",
        method: "GET",
        path: P_RG_PROFILES,
        operationId: "Profiles_ListByResourceGroup",
        inputSchema: resourceGroupSchema,
      },
      async (parsed): Promise<PageResult<Profile>> =>
        client.profilesListByResourceGroup({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "profiles_delete",
        description: "Deletes an existing CDN profile together with all of its sub-resources.",
        method: "DELETE",
        path: P_PROFILE,
        operationId: "Profiles_Delete",
        inputSchema: profileSchema,
      },
      async (parsed): Promise<void> =>
        client.profilesDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "profiles_get",
        description: "Gets a CDN profile with the specified profile name.",
        method: "GET",
        path: P_PROFILE,
        operationId: "Profiles_Get",
        inputSchema: profileSchema,
      },
      async (parsed): Promise<Profile> =>
        client.profilesGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "profiles_update",
        description: "Updates an existing CDN profile with the specified profile name.",
        method: "PATCH",
        path: P_PROFILE,
        operationId: "Profiles_Update",
        inputSchema: profileUpdateBody,
      },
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
    defineTool(
      {
        name: "profiles_create",
        description:
          "Creates a new CDN profile with a profile name under the specified subscription and resource group.",
        method: "PUT",
        path: P_PROFILE,
        operationId: "Profiles_Create",
        inputSchema: profileCreateBody,
      },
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
    defineTool(
      {
        name: "profiles_list_resource_usage",
        description: "Checks the quota and actual usage of endpoints under the given CDN profile.",
        method: "POST",
        path: P_PROFILE_USAGE,
        operationId: "Profiles_ListResourceUsage",
        inputSchema: profileSchema,
      },
      async (parsed): Promise<PageResult<ResourceUsage>> =>
        client.profilesListResourceUsage({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "endpoints_list_by_profile",
        description: "Lists existing CDN endpoints of a profile.",
        method: "GET",
        path: P_ENDPOINTS,
        operationId: "Endpoints_ListByProfile",
        inputSchema: profileSchema,
      },
      async (parsed): Promise<PageResult<Endpoint>> =>
        client.endpointsListByProfile({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "endpoints_delete",
        description: "Deletes an existing CDN endpoint with the specified endpoint name.",
        method: "DELETE",
        path: P_ENDPOINT,
        operationId: "Endpoints_Delete",
        inputSchema: endpointSchema,
      },
      async (parsed): Promise<void> =>
        client.endpointsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "endpoints_get",
        description: "Gets an existing CDN endpoint with the specified endpoint name.",
        method: "GET",
        path: P_ENDPOINT,
        operationId: "Endpoints_Get",
        inputSchema: endpointSchema,
      },
      async (parsed): Promise<Endpoint> =>
        client.endpointsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "endpoints_update",
        description: "Updates an existing CDN endpoint; only tags and Origin HostHeader are mutable.",
        method: "PATCH",
        path: P_ENDPOINT,
        operationId: "Endpoints_Update",
        inputSchema: endpointUpdateBody,
      },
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
    defineTool(
      {
        name: "endpoints_create",
        description: "Creates a new CDN endpoint with the specified endpoint name under a profile.",
        method: "PUT",
        path: P_ENDPOINT,
        operationId: "Endpoints_Create",
        inputSchema: endpointCreateBody,
      },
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
    defineTool(
      {
        name: "endpoints_list_resource_usage",
        description:
          "Checks the quota and usage of geo filters and custom domains under the given endpoint.",
        method: "POST",
        path: P_ENDPOINT_USAGE,
        operationId: "Endpoints_ListResourceUsage",
        inputSchema: endpointSchema,
      },
      async (parsed): Promise<PageResult<ResourceUsage>> =>
        client.endpointsListResourceUsage({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "custom_domains_list_by_endpoint",
        description: "Lists all of the existing custom domains within an endpoint.",
        method: "GET",
        path: P_CUSTOM_DOMAINS,
        operationId: "CustomDomains_ListByEndpoint",
        inputSchema: endpointSchema,
      },
      async (parsed): Promise<PageResult<CustomDomain>> =>
        client.customDomainsListByEndpoint({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "custom_domains_delete",
        description: "Deletes an existing custom domain within an endpoint.",
        method: "DELETE",
        path: P_CUSTOM_DOMAIN,
        operationId: "CustomDomains_Delete",
        inputSchema: customDomainSchema,
      },
      async (parsed): Promise<void> =>
        client.customDomainsDelete({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          customDomainName: parsed.customDomainName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "custom_domains_get",
        description: "Gets an existing custom domain within an endpoint.",
        method: "GET",
        path: P_CUSTOM_DOMAIN,
        operationId: "CustomDomains_Get",
        inputSchema: customDomainSchema,
      },
      async (parsed): Promise<CustomDomain> =>
        client.customDomainsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          customDomainName: parsed.customDomainName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "custom_domains_create",
        description: "Creates a new custom domain within an endpoint.",
        method: "PUT",
        path: P_CUSTOM_DOMAIN,
        operationId: "CustomDomains_Create",
        inputSchema: customDomainCreateBody,
      },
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
    defineTool(
      {
        name: "custom_domains_disable_custom_https",
        description: "Disables HTTPS delivery of the custom domain.",
        method: "POST",
        path: P_CUSTOM_DOMAIN_DISABLE,
        operationId: "CustomDomains_DisableCustomHttps",
        inputSchema: customDomainSchema,
      },
      async (parsed): Promise<void> =>
        client.customDomainsDisableCustomHttps({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          customDomainName: parsed.customDomainName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "custom_domains_enable_custom_https",
        description: "Enables HTTPS delivery of the custom domain using a CDN managed or user certificate.",
        method: "POST",
        path: P_CUSTOM_DOMAIN_ENABLE,
        operationId: "CustomDomains_EnableCustomHttps",
        inputSchema: customDomainHttpsBody,
      },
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
    defineTool(
      {
        name: "endpoints_load_content",
        description: "Pre-loads content into the CDN; available for Verizon profiles.",
        method: "POST",
        path: P_ENDPOINT_LOAD,
        operationId: "Endpoints_LoadContent",
        inputSchema: loadBody,
      },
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
    defineTool(
      {
        name: "origins_list_by_endpoint",
        description: "Lists all of the existing origins within an endpoint.",
        method: "GET",
        path: P_ORIGINS,
        operationId: "Origins_ListByEndpoint",
        inputSchema: endpointSchema,
      },
      async (parsed): Promise<PageResult<Origin>> =>
        client.originsListByEndpoint({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "origins_get",
        description: "Gets an existing origin within an endpoint.",
        method: "GET",
        path: P_ORIGIN,
        operationId: "Origins_Get",
        inputSchema: originSchema,
      },
      async (parsed): Promise<Origin> =>
        client.originsGet({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          originName: parsed.originName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "origins_update",
        description: "Updates an existing origin within an endpoint.",
        method: "PATCH",
        path: P_ORIGIN,
        operationId: "Origins_Update",
        inputSchema: originUpdateBody,
      },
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
    defineTool(
      {
        name: "endpoints_purge_content",
        description: "Removes content from the CDN.",
        method: "POST",
        path: P_ENDPOINT_PURGE,
        operationId: "Endpoints_PurgeContent",
        inputSchema: purgeBody,
      },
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
    defineTool(
      {
        name: "endpoints_start",
        description: "Starts an existing CDN endpoint that is in a stopped state.",
        method: "POST",
        path: P_ENDPOINT_START,
        operationId: "Endpoints_Start",
        inputSchema: endpointSchema,
      },
      async (parsed): Promise<Endpoint> =>
        client.endpointsStart({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "endpoints_stop",
        description: "Stops an existing running CDN endpoint.",
        method: "POST",
        path: P_ENDPOINT_STOP,
        operationId: "Endpoints_Stop",
        inputSchema: endpointSchema,
      },
      async (parsed): Promise<Endpoint> =>
        client.endpointsStop({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          endpointName: parsed.endpointName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "endpoints_validate_custom_domain",
        description: "Validates the custom domain mapping against the correct CDN endpoint in DNS.",
        method: "POST",
        path: P_ENDPOINT_VALIDATE,
        operationId: "Endpoints_ValidateCustomDomain",
        inputSchema: validateDomainBody,
      },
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
    defineTool(
      {
        name: "profiles_generate_sso_uri",
        description: "Generates a dynamic SSO URI used to sign in to the CDN supplemental portal.",
        method: "POST",
        path: P_PROFILE_SSO,
        operationId: "Profiles_GenerateSsoUri",
        inputSchema: profileSchema,
      },
      async (parsed): Promise<SsoUri> =>
        client.profilesGenerateSsoUri({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          apiVersion: parsed.apiVersion,
        })
    ),
    defineTool(
      {
        name: "profiles_list_supported_optimization_types",
        description: "Gets the supported optimization types for the current profile.",
        method: "POST",
        path: P_PROFILE_OPTIMIZATIONS,
        operationId: "Profiles_ListSupportedOptimizationTypes",
        inputSchema: profileSchema,
      },
      async (parsed): Promise<SupportedOptimizationTypesListResult> =>
        client.profilesListSupportedOptimizationTypes({
          subscriptionId: parsed.subscriptionId,
          resourceGroupName: parsed.resourceGroupName,
          profileName: parsed.profileName,
          apiVersion: parsed.apiVersion,
        })
    ),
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
