import { z } from "zod";
import {
  ApiError,
  FrontDoorClient,
  type CheckNameAvailabilityOutput,
  type CustomHttpsConfiguration,
  type FrontDoor,
  type FrontDoorListResult,
  type FrontendEndpoint,
  type FrontendEndpointsListResult,
  type PurgeParameters,
  type RulesEngine,
  type RulesEngineListResult,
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

/** Semantic MCP server exposing every operation of the Azure Front Door API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-2020-01-01-swagger";
const SERVER_VERSION = "2020-01-01";

const subscriptionId = z.string().min(1).optional().describe("Azure subscription id (defaults to the client one)");
const resourceGroupName = z.string().min(1).describe("Name of the resource group within the Azure subscription");
const frontDoorName = z
  .string()
  .min(1)
  .describe("Name of the Front Door, globally unique (5-64 characters)");
const rulesEngineName = z.string().min(1).describe("Name of the Rules Engine, unique within the Front Door");
const frontendEndpointName = z
  .string()
  .min(1)
  .describe("Name of the frontend endpoint, unique within the Front Door");

const nameAvailabilityInput = z
  .object({
    name: z.string().min(1).describe("The resource name to validate"),
    type: z
      .enum(["Microsoft.Network/frontDoors", "Microsoft.Network/frontDoors/frontendEndpoints"])
      .describe("Type of Front Door resource used in the availability check"),
  })
  .strict();

const subResource = z.object({ id: z.string().optional() }).strict();

const customHttpsConfiguration = z
  .object({
    certificateSource: z.enum(["AzureKeyVault", "FrontDoor"]),
    minimumTlsVersion: z.enum(["1.0", "1.2"]),
    protocolType: z.enum(["ServerNameIndication"]),
    frontDoorCertificateSourceParameters: z
      .object({ certificateType: z.enum(["Dedicated"]).optional() })
      .strict()
      .optional(),
    keyVaultCertificateSourceParameters: z
      .object({
        secretName: z.string().optional(),
        secretVersion: z.string().optional(),
        vault: subResource.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const frontDoorBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    tags: z.record(z.string()).optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const purgeParameters = z
  .object({
    contentPaths: z.array(z.string()).describe("Paths to purge, e.g. /pictures/city.png or /pictures/*"),
  })
  .strict();

const rulesEngineBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({ rules: z.array(z.record(z.unknown())).optional() })
      .strict()
      .optional(),
  })
  .strict();

const validateCustomDomainInput = z
  .object({ hostName: z.string().min(1).describe("The host name of the custom domain, must be a domain name") })
  .strict();

const availabilitySchema = z.object({ body: nameAvailabilityInput }).strict();
const availabilityWithSubscriptionSchema = z
  .object({ subscriptionId, body: nameAvailabilityInput })
  .strict();
const listFrontDoorsSchema = z.object({ subscriptionId }).strict();
const listByResourceGroupSchema = z.object({ subscriptionId, resourceGroupName }).strict();
const frontDoorKeySchema = z.object({ subscriptionId, resourceGroupName, frontDoorName }).strict();
const frontDoorBodySchema = z
  .object({ subscriptionId, resourceGroupName, frontDoorName, body: frontDoorBody })
  .strict();
const frontendEndpointKeySchema = z
  .object({ subscriptionId, resourceGroupName, frontDoorName, frontendEndpointName })
  .strict();
const enableHttpsSchema = z
  .object({
    subscriptionId,
    resourceGroupName,
    frontDoorName,
    frontendEndpointName,
    body: customHttpsConfiguration,
  })
  .strict();
const purgeSchema = z.object({ subscriptionId, resourceGroupName, frontDoorName, body: purgeParameters }).strict();
const rulesEngineKeySchema = z
  .object({ subscriptionId, resourceGroupName, frontDoorName, rulesEngineName })
  .strict();
const rulesEngineBodySchema = z
  .object({ subscriptionId, resourceGroupName, frontDoorName, rulesEngineName, body: rulesEngineBody })
  .strict();
const validateCustomDomainSchema = z
  .object({ subscriptionId, resourceGroupName, frontDoorName, body: validateCustomDomainInput })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FrontDoorClient): readonly McpTool[] {
  return [
    {
      name: "check_front_door_name_availability",
      description:
        "Check the availability of a Front Door resource name via POST /providers/Microsoft.Network/checkFrontDoorNameAvailability.",
      method: "POST",
      path: "/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      operationId: "CheckFrontDoorNameAvailability",
      inputSchema: availabilitySchema,
      handler: (input) =>
        run(
          availabilitySchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityOutput> => client.checkNameAvailability(parsed.body)
        ),
    },
    {
      name: "check_front_door_name_availability_with_subscription",
      description: "Check the availability of a Front Door subdomain within a subscription.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/checkFrontDoorNameAvailability",
      operationId: "CheckFrontDoorNameAvailabilityWithSubscription",
      inputSchema: availabilityWithSubscriptionSchema,
      handler: (input) =>
        run(
          availabilityWithSubscriptionSchema,
          input,
          async (parsed): Promise<CheckNameAvailabilityOutput> =>
            client.checkNameAvailabilityWithSubscription(parsed.body, parsed.subscriptionId)
        ),
    },
    {
      name: "front_doors_list",
      description: "List all Front Doors within an Azure subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/frontDoors",
      operationId: "FrontDoors_List",
      inputSchema: listFrontDoorsSchema,
      handler: (input) =>
        run(
          listFrontDoorsSchema,
          input,
          async (parsed): Promise<FrontDoorListResult> =>
            client.listFrontDoors({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "front_doors_list_by_resource_group",
      description: "List all Front Doors within a resource group of a subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors",
      operationId: "FrontDoors_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(
          listByResourceGroupSchema,
          input,
          async (parsed): Promise<FrontDoorListResult> =>
            client.listFrontDoorsByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
            })
        ),
    },
    {
      name: "front_doors_delete",
      description: "Delete an existing Front Door with the specified name.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_Delete",
      inputSchema: frontDoorKeySchema,
      handler: (input) =>
        run(frontDoorKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteFrontDoor({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
          });
        }),
    },
    {
      name: "front_doors_get",
      description: "Get a Front Door with the specified name under a subscription and resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_Get",
      inputSchema: frontDoorKeySchema,
      handler: (input) =>
        run(
          frontDoorKeySchema,
          input,
          async (parsed): Promise<FrontDoor> =>
            client.getFrontDoor({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
            })
        ),
    },
    {
      name: "front_doors_create_or_update",
      description: "Create a new Front Door or update an existing one with the supplied properties.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}",
      operationId: "FrontDoors_CreateOrUpdate",
      inputSchema: frontDoorBodySchema,
      handler: (input) =>
        run(
          frontDoorBodySchema,
          input,
          async (parsed): Promise<FrontDoor> =>
            client.createOrUpdateFrontDoor({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              body: parsed.body as FrontDoor,
            })
        ),
    },
    {
      name: "frontend_endpoints_list_by_front_door",
      description: "List all frontend endpoints within a Front Door.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints",
      operationId: "FrontendEndpoints_ListByFrontDoor",
      inputSchema: frontDoorKeySchema,
      handler: (input) =>
        run(
          frontDoorKeySchema,
          input,
          async (parsed): Promise<FrontendEndpointsListResult> =>
            client.listFrontendEndpoints({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
            })
        ),
    },
    {
      name: "frontend_endpoints_get",
      description: "Get a frontend endpoint with the specified name within a Front Door.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}",
      operationId: "FrontendEndpoints_Get",
      inputSchema: frontendEndpointKeySchema,
      handler: (input) =>
        run(
          frontendEndpointKeySchema,
          input,
          async (parsed): Promise<FrontendEndpoint> =>
            client.getFrontendEndpoint({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              frontendEndpointName: parsed.frontendEndpointName,
            })
        ),
    },
    {
      name: "frontend_endpoints_disable_https",
      description: "Disable a frontend endpoint for HTTPS traffic.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/disableHttps",
      operationId: "FrontendEndpoints_DisableHttps",
      inputSchema: frontendEndpointKeySchema,
      handler: (input) =>
        run(frontendEndpointKeySchema, input, async (parsed): Promise<void> => {
          await client.disableHttps({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
            frontendEndpointName: parsed.frontendEndpointName,
          });
        }),
    },
    {
      name: "frontend_endpoints_enable_https",
      description: "Enable a frontend endpoint for HTTPS traffic with the supplied TLS configuration.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/frontendEndpoints/{frontendEndpointName}/enableHttps",
      operationId: "FrontendEndpoints_EnableHttps",
      inputSchema: enableHttpsSchema,
      handler: (input) =>
        run(enableHttpsSchema, input, async (parsed): Promise<void> => {
          await client.enableHttps({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
            frontendEndpointName: parsed.frontendEndpointName,
            body: parsed.body as CustomHttpsConfiguration,
          });
        }),
    },
    {
      name: "endpoints_purge_content",
      description: "Remove content from the Front Door cache by path or wildcard.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/purge",
      operationId: "Endpoints_PurgeContent",
      inputSchema: purgeSchema,
      handler: (input) =>
        run(purgeSchema, input, async (parsed): Promise<void> => {
          await client.purgeContent({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
            body: parsed.body as PurgeParameters,
          });
        }),
    },
    {
      name: "rules_engines_list_by_front_door",
      description: "List all Rules Engine configurations within a Front Door.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines",
      operationId: "RulesEngines_ListByFrontDoor",
      inputSchema: frontDoorKeySchema,
      handler: (input) =>
        run(
          frontDoorKeySchema,
          input,
          async (parsed): Promise<RulesEngineListResult> =>
            client.listRulesEngines({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
            })
        ),
    },
    {
      name: "rules_engines_delete",
      description: "Delete an existing Rules Engine configuration.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}",
      operationId: "RulesEngines_Delete",
      inputSchema: rulesEngineKeySchema,
      handler: (input) =>
        run(rulesEngineKeySchema, input, async (parsed): Promise<void> => {
          await client.deleteRulesEngine({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            frontDoorName: parsed.frontDoorName,
            rulesEngineName: parsed.rulesEngineName,
          });
        }),
    },
    {
      name: "rules_engines_get",
      description: "Get a Rules Engine configuration with the specified name within a Front Door.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}",
      operationId: "RulesEngines_Get",
      inputSchema: rulesEngineKeySchema,
      handler: (input) =>
        run(
          rulesEngineKeySchema,
          input,
          async (parsed): Promise<RulesEngine> =>
            client.getRulesEngine({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              rulesEngineName: parsed.rulesEngineName,
            })
        ),
    },
    {
      name: "rules_engines_create_or_update",
      description: "Create or update a Rules Engine configuration within a Front Door.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/rulesEngines/{rulesEngineName}",
      operationId: "RulesEngines_CreateOrUpdate",
      inputSchema: rulesEngineBodySchema,
      handler: (input) =>
        run(
          rulesEngineBodySchema,
          input,
          async (parsed): Promise<RulesEngine> =>
            client.createOrUpdateRulesEngine({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              rulesEngineName: parsed.rulesEngineName,
              body: parsed.body as RulesEngine,
            })
        ),
    },
    {
      name: "front_doors_validate_custom_domain",
      description: "Validate that a custom domain maps to the correct Front Door endpoint in DNS.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/frontDoors/{frontDoorName}/validateCustomDomain",
      operationId: "FrontDoors_ValidateCustomDomain",
      inputSchema: validateCustomDomainSchema,
      handler: (input) =>
        run(
          validateCustomDomainSchema,
          input,
          async (parsed): Promise<ValidateCustomDomainOutput> =>
            client.validateCustomDomain({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              frontDoorName: parsed.frontDoorName,
              body: parsed.body as ValidateCustomDomainInput,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FrontDoorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FrontDoorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FrontDoorClient());
