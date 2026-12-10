import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityInput,
  type CheckNameAvailabilityOutput,
  type CustomHttpsConfiguration,
  type FrontDoor,
  type FrontDoorListResult,
  type FrontendEndpoint,
  type FrontendEndpointsListResult,
  type PurgeParameters,
  type ResourceType,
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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Front Door service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-2019-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const NAME_AVAILABILITY_PATH = "/providers/Microsoft.Network/checkFrontDoorNameAvailability";
const SUBSCRIPTION_NAME_AVAILABILITY_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability";
const SUBSCRIPTION_FRONT_DOORS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors";
const RESOURCE_GROUP_FRONT_DOORS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors";
const FRONT_DOOR_PATH = `${RESOURCE_GROUP_FRONT_DOORS_PATH}/{frontDoorName}`;
const FRONTEND_ENDPOINTS_PATH = `${FRONT_DOOR_PATH}/frontendEndpoints`;
const FRONTEND_ENDPOINT_PATH = `${FRONTEND_ENDPOINTS_PATH}/{frontendEndpointName}`;
const DISABLE_HTTPS_PATH = `${FRONTEND_ENDPOINT_PATH}/disableHttps`;
const ENABLE_HTTPS_PATH = `${FRONTEND_ENDPOINT_PATH}/enableHttps`;
const PURGE_PATH = `${FRONT_DOOR_PATH}/purge`;
const VALIDATE_CUSTOM_DOMAIN_PATH = `${FRONT_DOOR_PATH}/validateCustomDomain`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-05-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("Name of the Resource group within the Azure subscription");

const frontDoorNameSchema = z
  .string()
  .min(5)
  .max(64)
  .describe("Name of the Front Door which is globally unique");

const frontendEndpointNameSchema = z
  .string()
  .min(1)
  .max(255)
  .describe("Name of the Frontend endpoint which is unique within the Front Door");

const resourceTypeSchema = z
  .enum(["Microsoft.Network/frontDoors", "Microsoft.Network/frontDoors/frontendEndpoints"])
  .describe("Type of Front Door resource used in CheckNameAvailability");

const subResourceSchema = z
  .object({ id: z.string().optional().describe("Resource ID") })
  .describe("Reference to another subresource");

const nameAvailabilityInputSchema = z
  .object({
    name: z.string().min(1).describe("The resource name to validate"),
    type: resourceTypeSchema,
  })
  .strict()
  .describe("Input of CheckNameAvailability API");

const cacheConfigurationSchema = z
  .object({
    dynamicCompression: z.enum(["Enabled", "Disabled"]).optional(),
    queryParameterStripDirective: z.enum(["StripNone", "StripAll"]).optional(),
  })
  .describe("Caching settings for a caching-type route");

const routeConfigurationSchema = z
  .object({
    "@odata.type": z.string().min(1).describe("Discriminator of the route configuration"),
    backendPool: subResourceSchema.optional(),
    cacheConfiguration: cacheConfigurationSchema.optional(),
    customForwardingPath: z.string().optional(),
    forwardingProtocol: z.enum(["HttpOnly", "HttpsOnly", "MatchRequest"]).optional(),
    customFragment: z.string().optional(),
    customHost: z.string().optional(),
    customPath: z.string().optional(),
    customQueryString: z.string().optional(),
    redirectProtocol: z.enum(["HttpOnly", "HttpsOnly", "MatchRequest"]).optional(),
    redirectType: z.enum(["Moved", "Found", "TemporaryRedirect", "PermanentRedirect"]).optional(),
  })
  .describe("Base configuration for all types of route");

const backendSchema = z
  .object({
    address: z.string().optional(),
    backendHostHeader: z.string().optional(),
    enabledState: z.enum(["Enabled", "Disabled"]).optional(),
    httpPort: z.number().int().min(1).max(65535).optional(),
    httpsPort: z.number().int().min(1).max(65535).optional(),
    priority: z.number().int().min(1).max(5).optional(),
    weight: z.number().int().min(1).max(1000).optional(),
  })
  .describe("Backend address of a Front Door load balancer");

const backendPoolSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        backends: z.array(backendSchema).optional(),
        healthProbeSettings: subResourceSchema.optional(),
        loadBalancingSettings: subResourceSchema.optional(),
        resourceState: z
          .enum(["Creating", "Enabling", "Enabled", "Disabling", "Disabled", "Deleting"])
          .optional(),
      })
      .optional(),
  })
  .describe("A backend pool is a collection of backends that can be routed to");

const frontendEndpointSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        hostName: z.string().optional(),
        sessionAffinityEnabledState: z.enum(["Enabled", "Disabled"]).optional(),
        sessionAffinityTtlSeconds: z.number().int().optional(),
        webApplicationFirewallPolicyLink: subResourceSchema.optional(),
      })
      .optional(),
  })
  .describe("A frontend endpoint used for routing");

const frontDoorSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        backendPools: z.array(backendPoolSchema).optional(),
        backendPoolsSettings: z
          .object({
            enforceCertificateNameCheck: z.enum(["Enabled", "Disabled"]).optional(),
            sendRecvTimeoutSeconds: z.number().int().min(16).optional(),
          })
          .optional(),
        enabledState: z.enum(["Enabled", "Disabled"]).optional(),
        friendlyName: z.string().optional(),
        frontendEndpoints: z.array(frontendEndpointSchema).optional(),
        healthProbeSettings: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              type: z.string().optional(),
              properties: z
                .object({
                  enabledState: z.enum(["Enabled", "Disabled"]).optional(),
                  healthProbeMethod: z.enum(["GET", "HEAD"]).optional(),
                  intervalInSeconds: z.number().int().optional(),
                  path: z.string().optional(),
                  protocol: z.enum(["Http", "Https"]).optional(),
                })
                .optional(),
            })
          )
          .optional(),
        loadBalancingSettings: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              type: z.string().optional(),
              properties: z
                .object({
                  additionalLatencyMilliseconds: z.number().int().optional(),
                  sampleSize: z.number().int().optional(),
                  successfulSamplesRequired: z.number().int().optional(),
                })
                .optional(),
            })
          )
          .optional(),
        routingRules: z
          .array(
            z.object({
              id: z.string().optional(),
              name: z.string().optional(),
              type: z.string().optional(),
              properties: z
                .object({
                  acceptedProtocols: z.array(z.enum(["Http", "Https"])).optional(),
                  enabledState: z.enum(["Enabled", "Disabled"]).optional(),
                  frontendEndpoints: z.array(subResourceSchema).optional(),
                  patternsToMatch: z.array(z.string()).optional(),
                  routeConfiguration: routeConfigurationSchema.optional(),
                })
                .optional(),
            })
          )
          .optional(),
      })
      .optional()
      .describe("The JSON object that contains the properties required to create an endpoint"),
  })
  .describe("Front Door represents a collection of backend endpoints to route traffic to");

const customHttpsConfigurationSchema = z
  .object({
    certificateSource: z.enum(["AzureKeyVault", "FrontDoor"]).optional(),
    frontDoorCertificateSourceParameters: z
      .object({ certificateType: z.enum(["Dedicated"]).optional() })
      .optional(),
    keyVaultCertificateSourceParameters: z
      .object({
        secretName: z.string().optional(),
        secretVersion: z.string().optional(),
        vault: subResourceSchema.optional(),
      })
      .optional(),
    minimumTlsVersion: z.enum(["1.0", "1.2"]).optional(),
    protocolType: z.enum(["ServerNameIndication"]).optional(),
  })
  .describe("Https settings for a domain");

const purgeParametersSchema = z
  .object({
    contentPaths: z
      .array(z.string().min(1))
      .min(1)
      .describe("The path to the content to be purged"),
  })
  .strict()
  .describe("Parameters required for content purge");

const validateCustomDomainInputSchema = z
  .object({ hostName: z.string().min(1).describe("The host name of the custom domain") })
  .strict()
  .describe("Input of the custom domain to be validated for DNS mapping");

const subscriptionScopedSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const frontDoorScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    frontDoorName: frontDoorNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const frontendEndpointScopedSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    frontDoorName: frontDoorNameSchema,
    frontendEndpointName: frontendEndpointNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const nameAvailabilitySchema = z
  .object({ name: nameAvailabilityInputSchema, apiVersion: apiVersionSchema })
  .strict();

const subscriptionNameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: nameAvailabilityInputSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const frontDoorBodySchema = z
  .object({ frontDoor: frontDoorSchema, ...frontDoorScopedSchema.shape })
  .strict();

const purgeSchema = z
  .object({ purgeParameters: purgeParametersSchema, ...frontDoorScopedSchema.shape })
  .strict();

const validateCustomDomainSchema = z
  .object({
    validateCustomDomainInput: validateCustomDomainInputSchema,
    ...frontDoorScopedSchema.shape,
  })
  .strict();

const enableHttpsSchema = z
  .object({
    customHttpsConfiguration: customHttpsConfigurationSchema,
    ...frontendEndpointScopedSchema.shape,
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
      name: "check_front_door_name_availability",
      description:
        "Checks the availability of a Front Door resource name via POST " + `${NAME_AVAILABILITY_PATH}.`,
      method: "POST",
      path: NAME_AVAILABILITY_PATH,
      operationId: "CheckFrontDoorNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(nameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityOutput> =>
          client.checkFrontDoorNameAvailability(parsed.name as CheckNameAvailabilityInput, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "check_front_door_name_availability_with_subscription",
      description:
        "Checks the availability of a Front Door subdomain via POST " +
        `${SUBSCRIPTION_NAME_AVAILABILITY_PATH}.`,
      method: "POST",
      path: SUBSCRIPTION_NAME_AVAILABILITY_PATH,
      operationId: "CheckFrontDoorNameAvailabilityWithSubscription",
      inputSchema: subscriptionNameAvailabilitySchema,
      handler: (input) =>
        run(
          subscriptionNameAvailabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityOutput> =>
            client.checkFrontDoorNameAvailabilityWithSubscription(
              parsed.name as CheckNameAvailabilityInput,
              { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion }
            )
        ),
    },
    {
      name: "front_doors_list",
      description:
        "Lists all of the Front Doors within an Azure subscription via GET " +
        `${SUBSCRIPTION_FRONT_DOORS_PATH}.`,
      method: "GET",
      path: SUBSCRIPTION_FRONT_DOORS_PATH,
      operationId: "FrontDoors_List",
      inputSchema: subscriptionScopedSchema,
      handler: (input) =>
        run(
          subscriptionScopedSchema,
          input,
          async (parsed): Promise<FrontDoorListResult> =>
            client.listFrontDoors({
              subscriptionId: parsed.subscriptionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "front_doors_list_by_resource_group",
      description:
        "Lists all of the Front Doors within a resource group via GET " +
        `${RESOURCE_GROUP_FRONT_DOORS_PATH}.`,
      method: "GET",
      path: RESOURCE_GROUP_FRONT_DOORS_PATH,
      operationId: "FrontDoors_ListByResourceGroup",
      inputSchema: resourceGroupScopedSchema,
      handler: (input) =>
        run(
          resourceGroupScopedSchema,
          input,
          async (parsed): Promise<FrontDoorListResult> =>
            client.listFrontDoorsByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "front_doors_get",
      description: "Gets a Front Door with the specified name via GET " + `${FRONT_DOOR_PATH}.`,
      method: "GET",
      path: FRONT_DOOR_PATH,
      operationId: "FrontDoors_Get",
      inputSchema: frontDoorScopedSchema,
      handler: (input) =>
        run(frontDoorScopedSchema, input, async (parsed): Promise<FrontDoor> =>
          client.getFrontDoor({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "front_doors_create_or_update",
      description: "Creates or updates a Front Door via PUT " + `${FRONT_DOOR_PATH}.`,
      method: "PUT",
      path: FRONT_DOOR_PATH,
      operationId: "FrontDoors_CreateOrUpdate",
      inputSchema: frontDoorBodySchema,
      handler: (input) =>
        run(frontDoorBodySchema, input, async (parsed): Promise<FrontDoor> =>
          client.createOrUpdateFrontDoor(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              apiVersion: parsed.apiVersion,
            },
            parsed.frontDoor as FrontDoor
          )
        ),
    },
    {
      name: "front_doors_delete",
      description: "Deletes an existing Front Door via DELETE " + `${FRONT_DOOR_PATH}.`,
      method: "DELETE",
      path: FRONT_DOOR_PATH,
      operationId: "FrontDoors_Delete",
      inputSchema: frontDoorScopedSchema,
      handler: (input) =>
        run(frontDoorScopedSchema, input, async (parsed): Promise<void> =>
          client.deleteFrontDoor({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "frontend_endpoints_list_by_front_door",
      description:
        "Lists all of the frontend endpoints within a Front Door via GET " + `${FRONTEND_ENDPOINTS_PATH}.`,
      method: "GET",
      path: FRONTEND_ENDPOINTS_PATH,
      operationId: "FrontendEndpoints_ListByFrontDoor",
      inputSchema: frontDoorScopedSchema,
      handler: (input) =>
        run(
          frontDoorScopedSchema,
          input,
          async (parsed): Promise<FrontendEndpointsListResult> =>
            client.listFrontendEndpoints({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "frontend_endpoints_get",
      description:
        "Gets a Frontend endpoint with the specified name via GET " + `${FRONTEND_ENDPOINT_PATH}.`,
      method: "GET",
      path: FRONTEND_ENDPOINT_PATH,
      operationId: "FrontendEndpoints_Get",
      inputSchema: frontendEndpointScopedSchema,
      handler: (input) =>
        run(
          frontendEndpointScopedSchema,
          input,
          async (parsed): Promise<FrontendEndpoint> =>
            client.getFrontendEndpoint({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              frontendEndpointName: parsed.frontendEndpointName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "frontend_endpoints_disable_https",
      description: "Disables a frontend endpoint for HTTPS traffic via POST " + `${DISABLE_HTTPS_PATH}.`,
      method: "POST",
      path: DISABLE_HTTPS_PATH,
      operationId: "FrontendEndpoints_DisableHttps",
      inputSchema: frontendEndpointScopedSchema,
      handler: (input) =>
        run(frontendEndpointScopedSchema, input, async (parsed): Promise<void> =>
          client.disableHttps({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
            frontendEndpointName: parsed.frontendEndpointName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "frontend_endpoints_enable_https",
      description: "Enables a frontend endpoint for HTTPS traffic via POST " + `${ENABLE_HTTPS_PATH}.`,
      method: "POST",
      path: ENABLE_HTTPS_PATH,
      operationId: "FrontendEndpoints_EnableHttps",
      inputSchema: enableHttpsSchema,
      handler: (input) =>
        run(enableHttpsSchema, input, async (parsed): Promise<void> =>
          client.enableHttps(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              frontendEndpointName: parsed.frontendEndpointName,
              apiVersion: parsed.apiVersion,
            },
            parsed.customHttpsConfiguration as CustomHttpsConfiguration
          )
        ),
    },
    {
      name: "endpoints_purge_content",
      description: "Removes content from Front Door via POST " + `${PURGE_PATH}.`,
      method: "POST",
      path: PURGE_PATH,
      operationId: "Endpoints_PurgeContent",
      inputSchema: purgeSchema,
      handler: (input) =>
        run(purgeSchema, input, async (parsed): Promise<void> =>
          client.purgeContent(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              apiVersion: parsed.apiVersion,
            },
            parsed.purgeParameters as PurgeParameters
          )
        ),
    },
    {
      name: "front_doors_validate_custom_domain",
      description:
        "Validates the custom domain mapping for DNS correctness via POST " +
        `${VALIDATE_CUSTOM_DOMAIN_PATH}.`,
      method: "POST",
      path: VALIDATE_CUSTOM_DOMAIN_PATH,
      operationId: "FrontDoors_ValidateCustomDomain",
      inputSchema: validateCustomDomainSchema,
      handler: (input) =>
        run(
          validateCustomDomainSchema,
          input,
          async (parsed): Promise<ValidateCustomDomainOutput> =>
            client.validateCustomDomain(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                frontDoorName: parsed.frontDoorName,
                apiVersion: parsed.apiVersion,
              },
              parsed.validateCustomDomainInput as ValidateCustomDomainInput
            )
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

/** Re-exported resource type union used by the name availability tools. */
export type { ResourceType };
