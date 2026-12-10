import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Web Resource Provider API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-resourceprovider-2016-03-01-swagger";
const SERVER_VERSION = "2016-03-01";

const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body as defined by the OpenAPI operation");

const subscriptionId = z.string().min(1).describe("Your Azure subscription ID (GUID-formatted string)");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w._()]+[^.]$/)
  .describe("Name of the resource group to which the resource belongs");

const sourceControlType = z.string().min(1).describe("Type of source control, e.g. GitHub or Bitbucket");

const publishingUserSchema = z.object({}).strict();

const updatePublishingUserSchema = z.object({ body: jsonBody }).strict();

const sourceControlCollectionSchema = z.object({}).strict();

const getSourceControlSchema = z.object({ sourceControlType }).strict();

const updateSourceControlSchema = z.object({ sourceControlType, body: jsonBody }).strict();

const billingMetersSchema = z
  .object({
    subscriptionId,
    billingLocation: z.string().min(1).optional().describe("Azure location of the billable resource"),
  })
  .strict();

const checkNameAvailabilitySchema = z.object({ subscriptionId, body: jsonBody }).strict();

const deploymentLocationsSchema = z.object({ subscriptionId }).strict();

const geoRegionsSchema = z
  .object({
    subscriptionId,
    sku: z
      .enum(["Free", "Shared", "Basic", "Standard", "Premium", "PremiumV2", "Dynamic", "Isolated"])
      .optional()
      .describe("Name of SKU used to filter the regions"),
    linuxWorkersEnabled: z.boolean().optional().describe("Keep only regions supporting Linux workers"),
  })
  .strict();

const listSitesByHostNameSchema = z.object({ subscriptionId, body: jsonBody }).strict();

const premierAddOnOffersSchema = z.object({ subscriptionId }).strict();

const skusSchema = z.object({ subscriptionId }).strict();

const verifyVnetSchema = z.object({ subscriptionId, body: jsonBody }).strict();

const moveResourcesSchema = z.object({ subscriptionId, resourceGroupName, body: jsonBody }).strict();

const validateSchema = z.object({ subscriptionId, resourceGroupName, body: jsonBody }).strict();

const validateMoveSchema = z.object({ subscriptionId, resourceGroupName, body: jsonBody }).strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function asBody(value: Record<string, unknown>): JsonObject {
  return value as JsonObject;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_publishing_user",
      description: "Gets the Azure Web publishing user credentials from GET /providers/Microsoft.Web/publishingUsers/web.",
      method: "GET",
      path: "/providers/Microsoft.Web/publishingUsers/web",
      operationId: "GetPublishingUser",
      inputSchema: publishingUserSchema,
      handler: (input) => run(publishingUserSchema, input, async () => client.getPublishingUser()),
    },
    {
      name: "update_publishing_user",
      description:
        "Updates the Azure Web publishing user credentials at PUT /providers/Microsoft.Web/publishingUsers/web.",
      method: "PUT",
      path: "/providers/Microsoft.Web/publishingUsers/web",
      operationId: "UpdatePublishingUser",
      inputSchema: updatePublishingUserSchema,
      handler: (input) =>
        run(updatePublishingUserSchema, input, async (parsed) =>
          client.updatePublishingUser(asBody(parsed.body))
        ),
    },
    {
      name: "list_source_controls",
      description:
        "Gets the source controls available for Azure websites from GET /providers/Microsoft.Web/sourcecontrols.",
      method: "GET",
      path: "/providers/Microsoft.Web/sourcecontrols",
      operationId: "ListSourceControls",
      inputSchema: sourceControlCollectionSchema,
      handler: (input) => run(sourceControlCollectionSchema, input, async () => client.listSourceControls()),
    },
    {
      name: "get_source_control",
      description:
        "Gets the source control OAuth token for a type from GET /providers/Microsoft.Web/sourcecontrols/{sourceControlType}.",
      method: "GET",
      path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
      operationId: "GetSourceControl",
      inputSchema: getSourceControlSchema,
      handler: (input) =>
        run(getSourceControlSchema, input, async (parsed) => client.getSourceControl(parsed.sourceControlType)),
    },
    {
      name: "update_source_control",
      description:
        "Updates the source control OAuth token for a type at PUT /providers/Microsoft.Web/sourcecontrols/{sourceControlType}.",
      method: "PUT",
      path: "/providers/Microsoft.Web/sourcecontrols/{sourceControlType}",
      operationId: "UpdateSourceControl",
      inputSchema: updateSourceControlSchema,
      handler: (input) =>
        run(updateSourceControlSchema, input, async (parsed) =>
          client.updateSourceControl(parsed.sourceControlType, asBody(parsed.body))
        ),
    },
    {
      name: "list_billing_meters",
      description:
        "Gets a list of meters for a given location from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/billingMeters",
      operationId: "BillingMeters_List",
      inputSchema: billingMetersSchema,
      handler: (input) =>
        run(billingMetersSchema, input, async (parsed) =>
          client.listBillingMeters(parsed.subscriptionId, { billingLocation: parsed.billingLocation })
        ),
    },
    {
      name: "check_name_availability",
      description:
        "Checks whether a resource name is available via POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/checknameavailability",
      operationId: "CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed) =>
          client.checkNameAvailability(parsed.subscriptionId, asBody(parsed.body))
        ),
    },
    {
      name: "get_subscription_deployment_locations",
      description:
        "Gets the list of available geo regions plus ministamps from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/deploymentLocations",
      operationId: "GetSubscriptionDeploymentLocations",
      inputSchema: deploymentLocationsSchema,
      handler: (input) =>
        run(deploymentLocationsSchema, input, async (parsed) =>
          client.getSubscriptionDeploymentLocations(parsed.subscriptionId)
        ),
    },
    {
      name: "list_geo_regions",
      description:
        "Gets the available geographical regions from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/geoRegions",
      operationId: "ListGeoRegions",
      inputSchema: geoRegionsSchema,
      handler: (input) =>
        run(geoRegionsSchema, input, async (parsed) =>
          client.listGeoRegions(parsed.subscriptionId, {
            sku: parsed.sku,
            linuxWorkersEnabled: parsed.linuxWorkersEnabled,
          })
        ),
    },
    {
      name: "list_site_identifiers_assigned_to_host_name",
      description:
        "Lists all apps assigned to a hostname via POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/listSitesAssignedToHostName",
      operationId: "ListSiteIdentifiersAssignedToHostName",
      inputSchema: listSitesByHostNameSchema,
      handler: (input) =>
        run(listSitesByHostNameSchema, input, async (parsed) =>
          client.listSiteIdentifiersAssignedToHostName(parsed.subscriptionId, asBody(parsed.body))
        ),
    },
    {
      name: "list_premier_add_on_offers",
      description:
        "Lists all premier add-on offers from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/premieraddonoffers",
      operationId: "ListPremierAddOnOffers",
      inputSchema: premierAddOnOffersSchema,
      handler: (input) =>
        run(premierAddOnOffersSchema, input, async (parsed) => client.listPremierAddOnOffers(parsed.subscriptionId)),
    },
    {
      name: "list_skus",
      description: "Lists all SKUs from GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/skus.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/skus",
      operationId: "ListSkus",
      inputSchema: skusSchema,
      handler: (input) => run(skusSchema, input, async (parsed) => client.listSkus(parsed.subscriptionId)),
    },
    {
      name: "verify_hosting_environment_vnet",
      description:
        "Verifies whether a VNET is compatible with an App Service Environment via POST /subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Web/verifyHostingEnvironmentVnet",
      operationId: "VerifyHostingEnvironmentVnet",
      inputSchema: verifyVnetSchema,
      handler: (input) =>
        run(verifyVnetSchema, input, async (parsed) =>
          client.verifyHostingEnvironmentVnet(parsed.subscriptionId, asBody(parsed.body))
        ),
    },
    {
      name: "move_resources",
      description:
        "Moves resources between resource groups via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/moveResources",
      operationId: "Move",
      inputSchema: moveResourcesSchema,
      handler: (input) =>
        run(moveResourcesSchema, input, async (parsed) =>
          client.moveResources(parsed.subscriptionId, parsed.resourceGroupName, asBody(parsed.body))
        ),
    },
    {
      name: "validate",
      description:
        "Validates whether a resource can be created via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/validate",
      operationId: "Validate",
      inputSchema: validateSchema,
      handler: (input) =>
        run(validateSchema, input, async (parsed) =>
          client.validate(parsed.subscriptionId, parsed.resourceGroupName, asBody(parsed.body))
        ),
    },
    {
      name: "validate_move",
      description:
        "Validates whether a resource can be moved via POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/validateMoveResources",
      operationId: "ValidateMove",
      inputSchema: validateMoveSchema,
      handler: (input) =>
        run(validateMoveSchema, input, async (parsed) =>
          client.validateMove(parsed.subscriptionId, parsed.resourceGroupName, asBody(parsed.body))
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
