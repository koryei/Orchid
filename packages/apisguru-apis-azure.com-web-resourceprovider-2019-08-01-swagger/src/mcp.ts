import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BillingMeterCollection,
  type CsmMoveResourceEnvelope,
  type DeploymentLocations,
  type GeoRegionCollection,
  type IdentifierCollection,
  type PremierAddOnOfferCollection,
  type PublishingUser,
  type ResourceNameAvailability,
  type ResourceNameAvailabilityRequest,
  type SkuInfos,
  type SourceControl,
  type SourceControlCollection,
  type ValidateRequest,
  type ValidateResponse,
  type VnetParameters,
  type VnetValidationFailureDetails,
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

/** Semantic MCP server exposing every operation of the Web Resource Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-resourceprovider-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Web";
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Your Azure subscription ID (GUID-formatted string).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group to which the resource belongs.");

const sourceControlTypeSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[-\w.]+$/)
  .describe("Type of source control, e.g. GitHub, Bitbucket, VSO.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2019-08-01).");

const proxyOnlyResourceSchema = z
  .object({
    id: z.string().optional().describe("Resource Id."),
    kind: z.string().optional().describe("Kind of resource."),
    name: z.string().optional().describe("Resource Name."),
    type: z.string().optional().describe("Resource type."),
  })
  .strict();

const publishingUserBodySchema = z
  .object({
    properties: z
      .object({
        publishingPassword: z.string().optional().describe("Password used for publishing."),
        publishingPasswordHash: z.string().optional().describe("Password hash used for publishing."),
        publishingPasswordHashSalt: z.string().optional().describe("Password hash salt used for publishing."),
        publishingUserName: z.string().min(1).describe("Username used for publishing."),
        scmUri: z.string().optional().describe("Url of SCM site."),
      })
      .strict()
      .optional(),
  })
  .merge(proxyOnlyResourceSchema);

const sourceControlBodySchema = z
  .object({
    properties: z
      .object({
        expirationTime: z.string().optional().describe("OAuth token expiration."),
        refreshToken: z.string().optional().describe("OAuth refresh token."),
        token: z.string().optional().describe("OAuth access token."),
        tokenSecret: z.string().optional().describe("OAuth access token secret."),
      })
      .strict()
      .optional(),
  })
  .merge(proxyOnlyResourceSchema);

const nameAvailabilityRequestSchema = z
  .object({
    isFqdn: z.boolean().optional().describe("Is fully qualified domain name."),
    name: z.string().min(1).describe("Resource name to verify."),
    type: z
      .enum([
        "Site",
        "Slot",
        "HostingEnvironment",
        "PublishingUser",
        "Microsoft.Web/sites",
        "Microsoft.Web/sites/slots",
        "Microsoft.Web/hostingEnvironments",
        "Microsoft.Web/publishingUsers",
      ])
      .describe("Resource type used for verification."),
  })
  .strict();

const hostNameIdentifierSchema = z
  .object({
    name: z.string().optional().describe("Name of the object."),
  })
  .strict();

const vnetParametersSchema = z
  .object({
    properties: z
      .object({
        vnetName: z.string().optional().describe("The name of the VNET to be validated."),
        vnetResourceGroup: z.string().optional().describe("The Resource Group of the VNET to be validated."),
        vnetSubnetName: z.string().optional().describe("The subnet name to be validated."),
      })
      .strict()
      .optional(),
  })
  .merge(proxyOnlyResourceSchema);

const moveEnvelopeSchema = z
  .object({
    resources: z.array(z.string()).optional().describe("Resource ids to move."),
    targetResourceGroup: z
      .string()
      .min(1)
      .max(90)
      .optional()
      .describe("Target resource group the resources should be moved to."),
  })
  .strict();

const validateRequestSchema = z
  .object({
    location: z.string().min(1).describe("Expected location of the resource."),
    name: z.string().min(1).describe("Resource name to verify."),
    type: z.enum(["ServerFarm", "Site"]).describe("Resource type used for verification."),
    properties: z
      .object({
        capacity: z.number().int().min(1).optional().describe("Target capacity of the App Service plan."),
        containerImagePlatform: z.string().optional().describe("Platform (windows or linux)."),
        containerImageRepository: z.string().optional().describe("Repository name (image name)."),
        containerImageTag: z.string().optional().describe("Image tag."),
        containerRegistryBaseUrl: z.string().optional().describe("Base URL of the container registry."),
        containerRegistryPassword: z.string().optional().describe("Password to access the container registry."),
        containerRegistryUsername: z.string().optional().describe("Username to access the container registry."),
        hostingEnvironment: z.string().optional().describe("Name of App Service Environment."),
        isSpot: z.boolean().optional().describe("True if the App Service plan is for Spot instances."),
        isXenon: z.boolean().optional().describe("True if the plan runs as a windows container."),
        needLinuxWorkers: z.boolean().optional().describe("True if the plan is for Linux workers."),
        serverFarmId: z.string().optional().describe("ARM resource ID of an App Service plan."),
        skuName: z.string().optional().describe("Name of the target SKU for the App Service plan."),
      })
      .strict(),
  })
  .strict();

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const sourceControlSchema = z
  .object({
    sourceControlType: sourceControlTypeSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const sourceControlWithBodySchema = z
  .object({
    sourceControlType: sourceControlTypeSchema,
    body: sourceControlBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const publishingUserSchema = z
  .object({
    body: publishingUserBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const billingMetersSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    billingLocation: z.string().optional().describe("Azure Location of billable resource."),
    osType: z.string().optional().describe("App Service OS type meters used for."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const geoRegionsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    sku: z
      .enum([
        "Free",
        "Shared",
        "Basic",
        "Standard",
        "Premium",
        "Dynamic",
        "Isolated",
        "PremiumV2",
        "ElasticPremium",
        "ElasticIsolated",
      ])
      .optional()
      .describe("Name of SKU used to filter the regions."),
    linuxWorkersEnabled: z.boolean().optional().describe("Filter to regions that support Linux workers."),
    xenonWorkersEnabled: z.boolean().optional().describe("Filter to regions that support Xenon workers."),
    linuxDynamicWorkersEnabled: z
      .boolean()
      .optional()
      .describe("Filter to regions that support Linux Consumption Workers."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionWithBodySchema = <Body extends z.ZodTypeAny>(body: Body): z.ZodObject<z.ZodRawShape> =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      body,
      apiVersion: apiVersionSchema,
    })
    .strict();

const resourceGroupWithBodySchema = <Body extends z.ZodTypeAny>(body: Body): z.ZodObject<z.ZodRawShape> =>
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      body,
      apiVersion: apiVersionSchema,
    })
    .strict();

const checkNameAvailabilitySchema = subscriptionWithBodySchema(nameAvailabilityRequestSchema);
const verifyVnetSchema = subscriptionWithBodySchema(vnetParametersSchema);
const hostNameSchema = subscriptionWithBodySchema(hostNameIdentifierSchema);
const moveSchema = resourceGroupWithBodySchema(moveEnvelopeSchema);
const validateSchema = resourceGroupWithBodySchema(validateRequestSchema);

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_publishing_user",
      description: "Gets the publishing user credentials from GET /providers/Microsoft.Web/publishingUsers/web.",
      method: "GET",
      path: "/providers/Microsoft.Web/publishingUsers/web",
      operationId: "GetPublishingUser",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<PublishingUser> =>
          client.getPublishingUser({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "update_publishing_user",
      description: "Updates the publishing user credentials via PUT /providers/Microsoft.Web/publishingUsers/web.",
      method: "PUT",
      path: "/providers/Microsoft.Web/publishingUsers/web",
      operationId: "UpdatePublishingUser",
      inputSchema: publishingUserSchema,
      handler: (input) =>
        run(publishingUserSchema, input, async (parsed): Promise<PublishingUser> =>
          client.updatePublishingUser(parsed.body as PublishingUser, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_source_controls",
      description: "Gets the source controls available for Azure websites.",
      method: "GET",
      path: "/providers/Microsoft.Web/sourcecontrols",
      operationId: "ListSourceControls",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<SourceControlCollection> =>
          client.listSourceControls({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_source_control",
      description: "Gets the source control token for a given source control type.",
      method: "GET",
      path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
      operationId: "GetSourceControl",
      inputSchema: sourceControlSchema,
      handler: (input) =>
        run(sourceControlSchema, input, async (parsed): Promise<SourceControl> =>
          client.getSourceControl({ sourceControlType: parsed.sourceControlType }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "update_source_control",
      description: "Updates the source control token for a given source control type.",
      method: "PUT",
      path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
      operationId: "UpdateSourceControl",
      inputSchema: sourceControlWithBodySchema,
      handler: (input) =>
        run(sourceControlWithBodySchema, input, async (parsed): Promise<SourceControl> =>
          client.updateSourceControl(
            { sourceControlType: parsed.sourceControlType },
            parsed.body as SourceControl,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_billing_meters",
      description: "Gets a list of billing meters for a given location.",
      method: "GET",
      path: `${SUB_BASE}/billingMeters`,
      operationId: "ListBillingMeters",
      inputSchema: billingMetersSchema,
      handler: (input) =>
        run(billingMetersSchema, input, async (parsed): Promise<BillingMeterCollection> =>
          client.listBillingMeters(
            {
              subscriptionId: parsed.subscriptionId,
              billingLocation: parsed.billingLocation,
              osType: parsed.osType,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "check_name_availability",
      description: "Checks if an App Service resource name is available.",
      method: "POST",
      path: `${SUB_BASE}/checknameavailability`,
      operationId: "CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<ResourceNameAvailability> =>
          client.checkNameAvailability(
            parsed.subscriptionId,
            parsed.body as ResourceNameAvailabilityRequest,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_subscription_deployment_locations",
      description: "Gets the list of available geo regions plus ministamps for the subscription.",
      method: "GET",
      path: `${SUB_BASE}/deploymentLocations`,
      operationId: "GetSubscriptionDeploymentLocations",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<DeploymentLocations> =>
          client.getSubscriptionDeploymentLocations(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_geo_regions",
      description: "Gets a list of available geographical regions, optionally filtered by SKU and worker support.",
      method: "GET",
      path: `${SUB_BASE}/geoRegions`,
      operationId: "ListGeoRegions",
      inputSchema: geoRegionsSchema,
      handler: (input) =>
        run(geoRegionsSchema, input, async (parsed): Promise<GeoRegionCollection> =>
          client.listGeoRegions(
            {
              subscriptionId: parsed.subscriptionId,
              sku: parsed.sku,
              linuxWorkersEnabled: parsed.linuxWorkersEnabled,
              xenonWorkersEnabled: parsed.xenonWorkersEnabled,
              linuxDynamicWorkersEnabled: parsed.linuxDynamicWorkersEnabled,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_identifiers_assigned_to_host_name",
      description: "Lists all apps that are assigned to a hostname.",
      method: "POST",
      path: `${SUB_BASE}/listSitesAssignedToHostName`,
      operationId: "ListSiteIdentifiersAssignedToHostName",
      inputSchema: hostNameSchema,
      handler: (input) =>
        run(hostNameSchema, input, async (parsed): Promise<IdentifierCollection> =>
          client.listSiteIdentifiersAssignedToHostName(parsed.subscriptionId, parsed.body, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_premier_add_on_offers",
      description: "Lists all premier add-on offers for the subscription.",
      method: "GET",
      path: `${SUB_BASE}/premieraddonoffers`,
      operationId: "ListPremierAddOnOffers",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PremierAddOnOfferCollection> =>
          client.listPremierAddOnOffers(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_skus",
      description: "Lists all SKUs the subscription is able to use.",
      method: "GET",
      path: `${SUB_BASE}/skus`,
      operationId: "ListSkus",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SkuInfos> =>
          client.listSkus(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "verify_hosting_environment_vnet",
      description: "Verifies if a VNET is compatible with an App Service Environment by analyzing NSG rules.",
      method: "POST",
      path: `${SUB_BASE}/verifyHostingEnvironmentVnet`,
      operationId: "VerifyHostingEnvironmentVnet",
      inputSchema: verifyVnetSchema,
      handler: (input) =>
        run(verifyVnetSchema, input, async (parsed): Promise<VnetValidationFailureDetails> =>
          client.verifyHostingEnvironmentVnet(
            parsed.subscriptionId,
            parsed.body as VnetParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "move",
      description: "Moves resources between resource groups.",
      method: "POST",
      path: `${RG_BASE}/moveResources`,
      operationId: "Move",
      inputSchema: moveSchema,
      handler: (input) =>
        run(moveSchema, input, async (parsed): Promise<void> =>
          client.move(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            parsed.body as CsmMoveResourceEnvelope,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "validate",
      description: "Validates if an App Service resource can be created.",
      method: "POST",
      path: `${RG_BASE}/providers/Microsoft.Web/validate`,
      operationId: "Validate",
      inputSchema: validateSchema,
      handler: (input) =>
        run(validateSchema, input, async (parsed): Promise<ValidateResponse> =>
          client.validate(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            parsed.body as ValidateRequest,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "validate_move",
      description: "Validates whether a resource can be moved to another resource group.",
      method: "POST",
      path: `${RG_BASE}/validateMoveResources`,
      operationId: "ValidateMove",
      inputSchema: moveSchema,
      handler: (input) =>
        run(moveSchema, input, async (parsed): Promise<void> =>
          client.validateMove(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            parsed.body as CsmMoveResourceEnvelope,
            { apiVersion: parsed.apiVersion }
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
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
