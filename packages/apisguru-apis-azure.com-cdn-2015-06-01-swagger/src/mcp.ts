import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityInput,
  type CheckNameAvailabilityOutput,
  type ClientOptions,
  type CustomDomain,
  type CustomDomainListResult,
  type CustomDomainParameters,
  type Endpoint,
  type EndpointListResult,
  type JsonObject,
  type JsonValue,
  type LoadParameters,
  type OperationListResult,
  type Origin,
  type OriginListResult,
  type OriginParameters,
  type Profile,
  type ProfileListResult,
  type PurgeParameters,
  type SsoUri,
  type ValidateCustomDomainInput,
  type ValidateCustomDomainOutput,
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
export interface McpTool<Schema extends z.ZodType = z.ZodType> {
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
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cdn-2015-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/* ------------------------------------------------------------------ */
/* OpenAPI path templates                                              */
/* ------------------------------------------------------------------ */

const SUBSCRIPTION_PROFILES = "/subscriptions/{subscriptionId}/providers/Microsoft.Cdn/profiles";
const PROFILES =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/profiles";
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINTS = `${PROFILE}/endpoints`;
const ENDPOINT = `${ENDPOINTS}/{endpointName}`;
const CUSTOM_DOMAINS = `${ENDPOINT}/customDomains`;
const CUSTOM_DOMAIN = `${CUSTOM_DOMAINS}/{customDomainName}`;
const ORIGINS = `${ENDPOINT}/origins`;
const ORIGIN = `${ORIGINS}/{originName}`;

/* ------------------------------------------------------------------ */
/* Shared Zod schema fragments                                         */
/* ------------------------------------------------------------------ */

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2015-06-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Azure Subscription ID");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the resource group within the Azure subscription");

const profileNameSchema = z
  .string()
  .min(1)
  .describe("Name of the CDN profile within the resource group");

const endpointNameSchema = z
  .string()
  .min(1)
  .describe("Name of the endpoint within the CDN profile");

const customDomainNameSchema = z
  .string()
  .min(1)
  .describe("Name of the custom domain within an endpoint");

const originNameSchema = z
  .string()
  .min(1)
  .describe("Name of the origin, unique within the endpoint");

const profilePathFields = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  profileName: profileNameSchema,
};

const endpointPathFields = { ...profilePathFields, endpointName: endpointNameSchema };
const customDomainPathFields = { ...endpointPathFields, customDomainName: customDomainNameSchema };
const originPathFields = { ...endpointPathFields, originName: originNameSchema };

const skuSchema = z
  .object({
    name: z.enum(["Standard", "Premium"]).optional().describe("Name of the pricing tier"),
  })
  .strict();

const tagsSchema = z
  .record(z.string(), z.string())
  .describe("Resource tags as key/value string pairs");

const deepCreatedOriginSchema = z
  .object({
    name: z.string().min(1).describe("Origin name"),
    properties: z
      .object({
        hostName: z.string().min(1).describe("Address of the origin"),
        httpPort: z.number().int().optional().describe("HTTP port, between 1 and 65535"),
        httpsPort: z.number().int().optional().describe("HTTPS port, between 1 and 65535"),
      })
      .strict()
      .optional(),
  })
  .strict();

const endpointPropertiesUpdateSchema = z
  .object({
    contentTypesToCompress: z.array(z.string()).optional(),
    isCompressionEnabled: z.boolean().optional(),
    isHttpAllowed: z.boolean().optional(),
    isHttpsAllowed: z.boolean().optional(),
    originHostHeader: z.string().optional(),
    originPath: z.string().optional(),
    queryStringCachingBehavior: z
      .enum(["IgnoreQueryString", "BypassCaching", "UseQueryString", "NotSet"])
      .optional(),
  })
  .strict();

const profileCreateBodySchema = z
  .object({
    location: z.string().min(1).describe("Profile location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        sku: skuSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const profileUpdateBodySchema = z
  .object({
    tags: tagsSchema,
  })
  .strict();

const endpointCreateBodySchema = z
  .object({
    location: z.string().min(1).describe("Endpoint location"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        origins: z.array(deepCreatedOriginSchema).min(1).describe("Origins served by the endpoint"),
        contentTypesToCompress: z.array(z.string()).optional(),
        isCompressionEnabled: z.boolean().optional(),
        isHttpAllowed: z.boolean().optional(),
        isHttpsAllowed: z.boolean().optional(),
        originHostHeader: z.string().optional(),
        originPath: z.string().optional(),
        queryStringCachingBehavior: z
          .enum(["IgnoreQueryString", "BypassCaching", "UseQueryString", "NotSet"])
          .optional(),
      })
      .strict(),
  })
  .strict();

const endpointUpdateBodySchema = z
  .object({
    tags: tagsSchema.optional(),
    properties: endpointPropertiesUpdateSchema.optional(),
  })
  .strict();

const customDomainBodySchema = z
  .object({
    properties: z
      .object({
        hostName: z.string().min(1).describe("Host name of the custom domain"),
      })
      .strict()
      .optional(),
  })
  .strict();

const originBodySchema = z
  .object({
    properties: z
      .object({
        hostName: z.string().min(1).describe("Address of the origin"),
        httpPort: z.number().int().optional(),
        httpsPort: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const contentPathsSchema = z
  .object({
    contentPaths: z.array(z.string()).min(1).describe("Content paths to act upon"),
  })
  .strict();

const checkNameAvailabilityBodySchema = z
  .object({
    name: z.string().min(1).describe("The resource name to validate"),
    type: z
      .literal("Microsoft.Cdn/Profiles/Endpoints")
      .describe("Type of CDN resource used in CheckNameAvailability"),
  })
  .strict();

const validateCustomDomainBodySchema = z
  .object({
    hostName: z.string().min(1).describe("Host name of the custom domain to validate"),
  })
  .strict();

/* ------------------------------------------------------------------ */
/* Tool plumbing                                                      */
/* ------------------------------------------------------------------ */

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

/** Normalise a validated body to a plain JSON object before it is serialised. */
function jsonBody(value: unknown): JsonObject {
  const json: JsonValue = JSON.parse(JSON.stringify(value));
  if (typeof json !== "object" || json === null || Array.isArray(json)) {
    throw new Error("Request body must be a JSON object");
  }
  return json;
}

interface ToolDefinition<Schema extends z.ZodType> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodType>(def: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await def.execute(parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Tool catalogue                                                     */
/* ------------------------------------------------------------------ */

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const tools: McpTool[] = [
    defineTool({
      name: "name_availability_check_name_availability",
      description:
        "Checks the availability of a CDN endpoint name without creating it, via POST /providers/Microsoft.Cdn/checkNameAvailability.",
      method: "POST",
      path: "/providers/Microsoft.Cdn/checkNameAvailability",
      operationId: "NameAvailability_CheckNameAvailability",
      inputSchema: z
        .object({
          apiVersion: apiVersionSchema,
          body: checkNameAvailabilityBodySchema,
        })
        .strict(),
      execute: async (input): Promise<CheckNameAvailabilityOutput> =>
        client.nameAvailabilityCheckNameAvailability({
          apiVersion: input.apiVersion,
          body: input.body as CheckNameAvailabilityInput,
        }),
    }),
    defineTool({
      name: "operations_list",
      description:
        "Lists all available CDN REST API operations, via GET /providers/Microsoft.Cdn/operations.",
      method: "GET",
      path: "/providers/Microsoft.Cdn/operations",
      operationId: "Operations_List",
      inputSchema: z.object({ apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<OperationListResult> =>
        client.operationsList({ apiVersion: input.apiVersion }),
    }),
    defineTool({
      name: "profiles_list_by_subscription_id",
      description: `Lists the CDN profiles within an Azure subscription, via GET ${SUBSCRIPTION_PROFILES}.`,
      method: "GET",
      path: SUBSCRIPTION_PROFILES,
      operationId: "Profiles_ListBySubscriptionId",
      inputSchema: z
        .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
        .strict(),
      execute: async (input): Promise<ProfileListResult> =>
        client.profilesListBySubscriptionId({
          subscriptionId: input.subscriptionId,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "profiles_list_by_resource_group",
      description: `Lists the CDN profiles within a resource group, via GET ${PROFILES}.`,
      method: "GET",
      path: PROFILES,
      operationId: "Profiles_ListByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      execute: async (input): Promise<ProfileListResult> =>
        client.profilesListByResourceGroup({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "profiles_delete_if_exists",
      description: `Deletes an existing CDN profile and all of its subresources, via DELETE ${PROFILE}.`,
      method: "DELETE",
      path: PROFILE,
      operationId: "Profiles_DeleteIfExists",
      inputSchema: z.object({ ...profilePathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<JsonValue | undefined> =>
        client.profilesDeleteIfExists({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "profiles_get",
      description: `Gets a CDN profile with the specified parameters, via GET ${PROFILE}.`,
      method: "GET",
      path: PROFILE,
      operationId: "Profiles_Get",
      inputSchema: z.object({ ...profilePathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<Profile> =>
        client.profilesGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "profiles_update",
      description: `Updates an existing CDN profile, via PATCH ${PROFILE}.`,
      method: "PATCH",
      path: PROFILE,
      operationId: "Profiles_Update",
      inputSchema: z
        .object({ ...profilePathFields, apiVersion: apiVersionSchema, body: profileUpdateBodySchema })
        .strict(),
      execute: async (input): Promise<Profile> =>
        client.profilesUpdate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          apiVersion: input.apiVersion,
          body: jsonBody(input.body),
        }),
    }),
    defineTool({
      name: "profiles_create",
      description: `Creates a new CDN profile, via PUT ${PROFILE}.`,
      method: "PUT",
      path: PROFILE,
      operationId: "Profiles_Create",
      inputSchema: z
        .object({ ...profilePathFields, apiVersion: apiVersionSchema, body: profileCreateBodySchema })
        .strict(),
      execute: async (input): Promise<Profile> =>
        client.profilesCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          apiVersion: input.apiVersion,
          body: jsonBody(input.body),
        }),
    }),
    defineTool({
      name: "endpoints_list_by_profile",
      description: `Lists existing CDN endpoints within a profile, via GET ${ENDPOINTS}.`,
      method: "GET",
      path: ENDPOINTS,
      operationId: "Endpoints_ListByProfile",
      inputSchema: z.object({ ...profilePathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<EndpointListResult> =>
        client.endpointsListByProfile({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "endpoints_delete_if_exists",
      description: `Deletes an existing CDN endpoint, via DELETE ${ENDPOINT}.`,
      method: "DELETE",
      path: ENDPOINT,
      operationId: "Endpoints_DeleteIfExists",
      inputSchema: z.object({ ...endpointPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<JsonValue | undefined> =>
        client.endpointsDeleteIfExists({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "endpoints_get",
      description: `Gets an existing CDN endpoint, via GET ${ENDPOINT}.`,
      method: "GET",
      path: ENDPOINT,
      operationId: "Endpoints_Get",
      inputSchema: z.object({ ...endpointPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<Endpoint> =>
        client.endpointsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "endpoints_update",
      description: `Updates an existing CDN endpoint (tags and origin host header), via PATCH ${ENDPOINT}.`,
      method: "PATCH",
      path: ENDPOINT,
      operationId: "Endpoints_Update",
      inputSchema: z
        .object({
          ...endpointPathFields,
          apiVersion: apiVersionSchema,
          body: endpointUpdateBodySchema,
        })
        .strict(),
      execute: async (input): Promise<Endpoint> =>
        client.endpointsUpdate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
          body: jsonBody(input.body),
        }),
    }),
    defineTool({
      name: "endpoints_create",
      description: `Creates a new CDN endpoint, via PUT ${ENDPOINT}.`,
      method: "PUT",
      path: ENDPOINT,
      operationId: "Endpoints_Create",
      inputSchema: z
        .object({
          ...endpointPathFields,
          apiVersion: apiVersionSchema,
          body: endpointCreateBodySchema,
        })
        .strict(),
      execute: async (input): Promise<Endpoint> =>
        client.endpointsCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
          body: jsonBody(input.body),
        }),
    }),
    defineTool({
      name: "custom_domains_list_by_endpoint",
      description: `Lists the existing CDN custom domains within an endpoint, via GET ${CUSTOM_DOMAINS}.`,
      method: "GET",
      path: CUSTOM_DOMAINS,
      operationId: "CustomDomains_ListByEndpoint",
      inputSchema: z.object({ ...endpointPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<CustomDomainListResult> =>
        client.customDomainsListByEndpoint({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "custom_domains_delete_if_exists",
      description: `Deletes an existing CDN custom domain within an endpoint, via DELETE ${CUSTOM_DOMAIN}.`,
      method: "DELETE",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_DeleteIfExists",
      inputSchema: z.object({ ...customDomainPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<JsonValue | undefined> =>
        client.customDomainsDeleteIfExists({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          customDomainName: input.customDomainName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "custom_domains_get",
      description: `Gets an existing CDN custom domain within an endpoint, via GET ${CUSTOM_DOMAIN}.`,
      method: "GET",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Get",
      inputSchema: z.object({ ...customDomainPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<CustomDomain> =>
        client.customDomainsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          customDomainName: input.customDomainName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "custom_domains_update",
      description: `Updates an existing CDN custom domain within an endpoint, via PATCH ${CUSTOM_DOMAIN}.`,
      method: "PATCH",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Update",
      inputSchema: z
        .object({
          ...customDomainPathFields,
          apiVersion: apiVersionSchema,
          body: customDomainBodySchema,
        })
        .strict(),
      execute: async (input): Promise<JsonValue | undefined> =>
        client.customDomainsUpdate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          customDomainName: input.customDomainName,
          apiVersion: input.apiVersion,
          body: input.body as CustomDomainParameters,
        }),
    }),
    defineTool({
      name: "custom_domains_create",
      description: `Creates a new CDN custom domain within an endpoint, via PUT ${CUSTOM_DOMAIN}.`,
      method: "PUT",
      path: CUSTOM_DOMAIN,
      operationId: "CustomDomains_Create",
      inputSchema: z
        .object({
          ...customDomainPathFields,
          apiVersion: apiVersionSchema,
          body: customDomainBodySchema,
        })
        .strict(),
      execute: async (input): Promise<CustomDomain> =>
        client.customDomainsCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          customDomainName: input.customDomainName,
          apiVersion: input.apiVersion,
          body: input.body as CustomDomainParameters,
        }),
    }),
    defineTool({
      name: "endpoints_load_content",
      description: `Forcibly pre-loads CDN endpoint content, via POST ${ENDPOINT}/load.`,
      method: "POST",
      path: `${ENDPOINT}/load`,
      operationId: "Endpoints_LoadContent",
      inputSchema: z
        .object({
          ...endpointPathFields,
          apiVersion: apiVersionSchema,
          body: contentPathsSchema,
        })
        .strict(),
      execute: async (input): Promise<JsonValue | undefined> =>
        client.endpointsLoadContent({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
          body: input.body as LoadParameters,
        }),
    }),
    defineTool({
      name: "origins_list_by_endpoint",
      description: `Lists the existing CDN origins within an endpoint, via GET ${ORIGINS}.`,
      method: "GET",
      path: ORIGINS,
      operationId: "Origins_ListByEndpoint",
      inputSchema: z.object({ ...endpointPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<OriginListResult> =>
        client.originsListByEndpoint({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "origins_delete_if_exists",
      description: `Deletes an existing CDN origin within an endpoint, via DELETE ${ORIGIN}.`,
      method: "DELETE",
      path: ORIGIN,
      operationId: "Origins_DeleteIfExists",
      inputSchema: z.object({ ...originPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<JsonValue | undefined> =>
        client.originsDeleteIfExists({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          originName: input.originName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "origins_get",
      description: `Gets an existing CDN origin within an endpoint, via GET ${ORIGIN}.`,
      method: "GET",
      path: ORIGIN,
      operationId: "Origins_Get",
      inputSchema: z.object({ ...originPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<Origin> =>
        client.originsGet({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          originName: input.originName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "origins_update",
      description: `Updates an existing CDN origin within an endpoint, via PATCH ${ORIGIN}.`,
      method: "PATCH",
      path: ORIGIN,
      operationId: "Origins_Update",
      inputSchema: z
        .object({ ...originPathFields, apiVersion: apiVersionSchema, body: originBodySchema })
        .strict(),
      execute: async (input): Promise<Origin> =>
        client.originsUpdate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          originName: input.originName,
          apiVersion: input.apiVersion,
          body: input.body as OriginParameters,
        }),
    }),
    defineTool({
      name: "origins_create",
      description: `Creates a new CDN origin within an endpoint, via PUT ${ORIGIN}.`,
      method: "PUT",
      path: ORIGIN,
      operationId: "Origins_Create",
      inputSchema: z
        .object({ ...originPathFields, apiVersion: apiVersionSchema, body: originBodySchema })
        .strict(),
      execute: async (input): Promise<Origin> =>
        client.originsCreate({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          originName: input.originName,
          apiVersion: input.apiVersion,
          body: input.body as OriginParameters,
        }),
    }),
    defineTool({
      name: "endpoints_purge_content",
      description: `Forcibly purges CDN endpoint content, via POST ${ENDPOINT}/purge.`,
      method: "POST",
      path: `${ENDPOINT}/purge`,
      operationId: "Endpoints_PurgeContent",
      inputSchema: z
        .object({
          ...endpointPathFields,
          apiVersion: apiVersionSchema,
          body: contentPathsSchema,
        })
        .strict(),
      execute: async (input): Promise<JsonValue | undefined> =>
        client.endpointsPurgeContent({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
          body: input.body as PurgeParameters,
        }),
    }),
    defineTool({
      name: "endpoints_start",
      description: `Starts an existing stopped CDN endpoint, via POST ${ENDPOINT}/start.`,
      method: "POST",
      path: `${ENDPOINT}/start`,
      operationId: "Endpoints_Start",
      inputSchema: z.object({ ...endpointPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<Endpoint | undefined> =>
        client.endpointsStart({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "endpoints_stop",
      description: `Stops an existing running CDN endpoint, via POST ${ENDPOINT}/stop.`,
      method: "POST",
      path: `${ENDPOINT}/stop`,
      operationId: "Endpoints_Stop",
      inputSchema: z.object({ ...endpointPathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<Endpoint | undefined> =>
        client.endpointsStop({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
        }),
    }),
    defineTool({
      name: "endpoints_validate_custom_domain",
      description: `Validates a custom domain mapping to ensure it maps to the correct CNAME in DNS, via POST ${ENDPOINT}/validateCustomDomain.`,
      method: "POST",
      path: `${ENDPOINT}/validateCustomDomain`,
      operationId: "Endpoints_ValidateCustomDomain",
      inputSchema: z
        .object({
          ...endpointPathFields,
          apiVersion: apiVersionSchema,
          body: validateCustomDomainBodySchema,
        })
        .strict(),
      execute: async (input): Promise<ValidateCustomDomainOutput> =>
        client.endpointsValidateCustomDomain({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          endpointName: input.endpointName,
          apiVersion: input.apiVersion,
          body: input.body as ValidateCustomDomainInput,
        }),
    }),
    defineTool({
      name: "profiles_generate_sso_uri",
      description: `Generates a dynamic SSO URI used to sign in to the CDN Supplemental Portal, via POST ${PROFILE}/generateSsoUri.`,
      method: "POST",
      path: `${PROFILE}/generateSsoUri`,
      operationId: "Profiles_GenerateSsoUri",
      inputSchema: z.object({ ...profilePathFields, apiVersion: apiVersionSchema }).strict(),
      execute: async (input): Promise<SsoUri> =>
        client.profilesGenerateSsoUri({
          subscriptionId: input.subscriptionId,
          resourceGroupName: input.resourceGroupName,
          profileName: input.profileName,
          apiVersion: input.apiVersion,
        }),
    }),
  ];
  return tools;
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
