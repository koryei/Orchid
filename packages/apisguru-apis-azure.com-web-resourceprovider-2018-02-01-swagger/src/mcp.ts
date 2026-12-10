import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BillingMeterCollection,
  type CsmMoveResourceEnvelope,
  type DeploymentLocations,
  type GeoRegionCollection,
  type Identifier,
  type IdentifierCollection,
  type PremierAddOnOfferCollection,
  type PublishingUser,
  type ResourceNameAvailability,
  type ResourceNameAvailabilityRequest,
  type SkuInfos,
  type SourceControl,
  type SourceControlCollection,
  type ValidateContainerSettingsRequest,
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

/** Semantic MCP server exposing every operation of the Azure Web RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-resourceprovider-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const PUBLISHING_USER_PATH = "/providers/Microsoft.Web/publishingUsers/web";
const SOURCE_CONTROLS_PATH = "/providers/Microsoft.Web/sourcecontrols";
const SOURCE_CONTROL_PATH = "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}";
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Web";
const RESOURCE_GROUP_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-02-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID. This is a GUID-formatted string.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");

const jsonObjectSchema = z.record(z.string(), z.unknown()).describe("Arbitrary JSON request payload");

const armResourceShape = {
  id: z.string().optional().describe("Resource Id."),
  kind: z.string().optional().describe("Kind of resource."),
  name: z.string().optional().describe("Resource Name."),
  type: z.string().optional().describe("Resource type."),
};

const publishingUserSchema = z
  .object({
    ...armResourceShape,
    properties: z
      .object({
        publishingPassword: z.string().optional(),
        publishingPasswordHash: z.string().optional(),
        publishingPasswordHashSalt: z.string().optional(),
        publishingUserName: z.string(),
        scmUri: z.string().optional(),
      })
      .optional(),
  })
  .strict();

const sourceControlSchema = z
  .object({
    ...armResourceShape,
    properties: z
      .object({
        expirationTime: z.string().optional(),
        refreshToken: z.string().optional(),
        token: z.string().optional(),
        tokenSecret: z.string().optional(),
      })
      .optional(),
  })
  .strict();

const sourceControlParamsSchema = z
  .object({
    sourceControlType: z.string().min(1).describe("Type of source control"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const apiVersionOnlySchema = z.object({ apiVersion: apiVersionSchema }).strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const billingMetersSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    billingLocation: z.string().optional().describe("Azure Location of billable resource"),
    osType: z.string().optional().describe("App Service OS type meters used for"),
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
    linuxWorkersEnabled: z.boolean().optional().describe("Filter to Linux worker regions."),
    xenonWorkersEnabled: z.boolean().optional().describe("Filter to Xenon worker regions."),
    linuxDynamicWorkersEnabled: z
      .boolean()
      .optional()
      .describe("Filter to Linux Consumption worker regions."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const nameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: z
      .object({
        isFqdn: z.boolean().optional(),
        name: z.string(),
        type: z.string(),
      })
      .strict()
      .describe("Name availability request."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const hostnameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: z.object({ name: z.string().optional() }).strict().describe("Hostname information."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const vnetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    body: z
      .object({
        ...armResourceShape,
        properties: z
          .object({
            vnetName: z.string().optional(),
            vnetResourceGroup: z.string().optional(),
            vnetSubnetName: z.string().optional(),
          })
          .optional(),
      })
      .strict()
      .describe("VNET information"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const moveEnvelopeSchema = z
  .object({
    resources: z.array(z.string()).optional(),
    targetResourceGroup: z.string().min(1).max(90).optional(),
  })
  .strict();

const moveSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    body: moveEnvelopeSchema.describe("Object that represents the resource to move."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const validateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    body: z
      .object({
        location: z.string(),
        name: z.string(),
        properties: z
          .object({
            capacity: z.number().int().min(1).optional(),
            hostingEnvironment: z.string().optional(),
            isSpot: z.boolean().optional(),
            isXenon: z.boolean().optional(),
            needLinuxWorkers: z.boolean().optional(),
            serverFarmId: z.string().optional(),
            skuName: z.string().optional(),
          })
          .strict(),
        type: z.enum(["ServerFarm", "Site"]),
      })
      .strict()
      .describe("Request with the resources to validate."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const validateContainerSettingsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    body: z
      .object({
        baseUrl: z.string().optional(),
        password: z.string().optional(),
        platform: z.string().optional(),
        repository: z.string().optional(),
        tag: z.string().optional(),
        username: z.string().optional(),
      })
      .strict(),
    apiVersion: apiVersionSchema,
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
      name: "get_publishing_user",
      description: `Gets publishing user from GET ${PUBLISHING_USER_PATH}.`,
      method: "GET",
      path: PUBLISHING_USER_PATH,
      operationId: "GetPublishingUser",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(apiVersionOnlySchema, input, async (parsed): Promise<PublishingUser> =>
          client.getPublishingUser({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "update_publishing_user",
      description: `Updates publishing user from PUT ${PUBLISHING_USER_PATH}.`,
      method: "PUT",
      path: PUBLISHING_USER_PATH,
      operationId: "UpdatePublishingUser",
      inputSchema: z.object({ body: publishingUserSchema, apiVersion: apiVersionSchema }).strict(),
      handler: (input) =>
        run(
          z.object({ body: publishingUserSchema, apiVersion: apiVersionSchema }).strict(),
          input,
          async (parsed): Promise<PublishingUser> =>
            client.updatePublishingUser(parsed.body, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "list_source_controls",
      description: `Gets the source controls available for Azure websites from GET ${SOURCE_CONTROLS_PATH}.`,
      method: "GET",
      path: SOURCE_CONTROLS_PATH,
      operationId: "ListSourceControls",
      inputSchema: apiVersionOnlySchema,
      handler: (input) =>
        run(apiVersionOnlySchema, input, async (parsed): Promise<SourceControlCollection> =>
          client.listSourceControls({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_source_control",
      description: `Gets source control token from GET ${SOURCE_CONTROL_PATH}.`,
      method: "GET",
      path: SOURCE_CONTROL_PATH,
      operationId: "GetSourceControl",
      inputSchema: sourceControlParamsSchema,
      handler: (input) =>
        run(sourceControlParamsSchema, input, async (parsed): Promise<SourceControl> =>
          client.getSourceControl({
            sourceControlType: parsed.sourceControlType,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "update_source_control",
      description: `Updates source control token from PUT ${SOURCE_CONTROL_PATH}.`,
      method: "PUT",
      path: SOURCE_CONTROL_PATH,
      operationId: "UpdateSourceControl",
      inputSchema: z
        .object({ sourceControlType: z.string().min(1), body: sourceControlSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              sourceControlType: z.string().min(1),
              body: sourceControlSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<SourceControl> =>
            client.updateSourceControl(
              { sourceControlType: parsed.sourceControlType, apiVersion: parsed.apiVersion },
              parsed.body
            )
        ),
    },
    {
      name: "list_billing_meters",
      description: `Gets a list of meters for a given location from GET ${SUBSCRIPTION_BASE}/billingMeters.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/billingMeters`,
      operationId: "ListBillingMeters",
      inputSchema: billingMetersSchema,
      handler: (input) =>
        run(billingMetersSchema, input, async (parsed): Promise<BillingMeterCollection> =>
          client.listBillingMeters({
            subscriptionId: parsed.subscriptionId,
            billingLocation: parsed.billingLocation,
            osType: parsed.osType,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "check_name_availability",
      description: `Checks if a resource name is available from POST ${SUBSCRIPTION_BASE}/checknameavailability.`,
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/checknameavailability`,
      operationId: "CheckNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(nameAvailabilitySchema, input, async (parsed): Promise<ResourceNameAvailability> =>
          client.checkNameAvailability(
            { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
            parsed.body as ResourceNameAvailabilityRequest
          )
        ),
    },
    {
      name: "get_subscription_deployment_locations",
      description: `Gets available geo regions plus ministamps from GET ${SUBSCRIPTION_BASE}/deploymentLocations.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/deploymentLocations`,
      operationId: "GetSubscriptionDeploymentLocations",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<DeploymentLocations> =>
          client.getSubscriptionDeploymentLocations({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_geo_regions",
      description: `Gets a list of available geographical regions from GET ${SUBSCRIPTION_BASE}/geoRegions.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/geoRegions`,
      operationId: "ListGeoRegions",
      inputSchema: geoRegionsSchema,
      handler: (input) =>
        run(geoRegionsSchema, input, async (parsed): Promise<GeoRegionCollection> =>
          client.listGeoRegions({
            subscriptionId: parsed.subscriptionId,
            sku: parsed.sku,
            linuxWorkersEnabled: parsed.linuxWorkersEnabled,
            xenonWorkersEnabled: parsed.xenonWorkersEnabled,
            linuxDynamicWorkersEnabled: parsed.linuxDynamicWorkersEnabled,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_site_identifiers_assigned_to_host_name",
      description: `Lists all apps assigned to a hostname from POST ${SUBSCRIPTION_BASE}/listSitesAssignedToHostName.`,
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/listSitesAssignedToHostName`,
      operationId: "ListSiteIdentifiersAssignedToHostName",
      inputSchema: hostnameSchema,
      handler: (input) =>
        run(hostnameSchema, input, async (parsed): Promise<IdentifierCollection> =>
          client.listSiteIdentifiersAssignedToHostName(
            { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
            parsed.body as Identifier
          )
        ),
    },
    {
      name: "list_premier_add_on_offers",
      description: `Lists all premier add-on offers from GET ${SUBSCRIPTION_BASE}/premieraddonoffers.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/premieraddonoffers`,
      operationId: "ListPremierAddOnOffers",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PremierAddOnOfferCollection> =>
          client.listPremierAddOnOffers({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "list_skus",
      description: `Lists all SKUs from GET ${SUBSCRIPTION_BASE}/skus.`,
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/skus`,
      operationId: "ListSkus",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SkuInfos> =>
          client.listSkus({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "verify_hosting_environment_vnet",
      description: `Verifies if a VNET is compatible with an App Service Environment from POST ${SUBSCRIPTION_BASE}/verifyHostingEnvironmentVnet.`,
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/verifyHostingEnvironmentVnet`,
      operationId: "VerifyHostingEnvironmentVnet",
      inputSchema: vnetSchema,
      handler: (input) =>
        run(vnetSchema, input, async (parsed): Promise<VnetValidationFailureDetails> =>
          client.verifyHostingEnvironmentVnet(
            { subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion },
            parsed.body as VnetParameters
          )
        ),
    },
    {
      name: "move_resources",
      description: `Moves resources between resource groups from POST ${RESOURCE_GROUP_BASE}/moveResources.`,
      method: "POST",
      path: `${RESOURCE_GROUP_BASE}/moveResources`,
      operationId: "Move",
      inputSchema: moveSchema,
      handler: (input) =>
        run(moveSchema, input, async (parsed): Promise<undefined> =>
          client.move(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as CsmMoveResourceEnvelope
          )
        ),
    },
    {
      name: "validate_resource",
      description: `Validates if a resource can be created from POST ${RESOURCE_GROUP_BASE}/providers/Microsoft.Web/validate.`,
      method: "POST",
      path: `${RESOURCE_GROUP_BASE}/providers/Microsoft.Web/validate`,
      operationId: "Validate",
      inputSchema: validateSchema,
      handler: (input) =>
        run(validateSchema, input, async (parsed): Promise<ValidateResponse> =>
          client.validate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as ValidateRequest
          )
        ),
    },
    {
      name: "validate_container_settings",
      description: `Validates whether container settings are correct from POST ${RESOURCE_GROUP_BASE}/providers/Microsoft.Web/validateContainerSettings.`,
      method: "POST",
      path: `${RESOURCE_GROUP_BASE}/providers/Microsoft.Web/validateContainerSettings`,
      operationId: "ValidateContainerSettings",
      inputSchema: validateContainerSettingsSchema,
      handler: (input) =>
        run(
          validateContainerSettingsSchema,
          input,
          async (parsed): Promise<Record<string, unknown>> =>
            client.validateContainerSettings(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body as ValidateContainerSettingsRequest
            )
        ),
    },
    {
      name: "validate_move_resources",
      description: `Validates whether a resource can be moved from POST ${RESOURCE_GROUP_BASE}/validateMoveResources.`,
      method: "POST",
      path: `${RESOURCE_GROUP_BASE}/validateMoveResources`,
      operationId: "ValidateMove",
      inputSchema: moveSchema,
      handler: (input) =>
        run(moveSchema, input, async (parsed): Promise<undefined> =>
          client.validateMove(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as CsmMoveResourceEnvelope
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

export { jsonObjectSchema };
