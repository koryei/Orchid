import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalysisServicesServer,
  type AnalysisServicesServerUpdateParameters,
  type AnalysisServicesServers,
  type CheckServerNameAvailabilityParameters,
  type CheckServerNameAvailabilityResult,
  type ClientOptions,
  type GatewayListStatusLive,
  type OperationListResult,
  type OperationStatus,
  type SkuEnumerationForExistingResourceResult,
  type SkuEnumerationForNewResourceResult,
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

/** Semantic MCP server exposing every operation of the Analysis Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-analysisservices-2017-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const LOCATION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}";
const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription.");

const locationSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The region name which the operation will lookup into, e.g. West US.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Azure Resource group of which a given Analysis Services server is part.");

const serverNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z][a-z0-9]*$/)
  .describe("The name of the Analysis Services server, 3-63 lowercase alphanumeric characters.");

const operationIdSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The target operation Id.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-08-01).");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("Name of the SKU level."),
    tier: z.enum(["Development", "Basic", "Standard"]).optional().describe("The Azure pricing tier of the SKU."),
    capacity: z.number().int().min(1).max(8).optional().describe("Instances in the read only query pool."),
  })
  .strict();

const administratorsSchema = z
  .object({
    members: z.array(z.string()).optional().describe("An array of administrator user identities."),
  })
  .strict();

const firewallRuleSchema = z
  .object({
    firewallRuleName: z.string().optional(),
    rangeStart: z.string().optional(),
    rangeEnd: z.string().optional(),
  })
  .strict();

const firewallSettingsSchema = z
  .object({
    enablePowerBIService: z.boolean().optional(),
    firewallRules: z.array(firewallRuleSchema).optional(),
  })
  .strict();

const gatewayDetailsSchema = z
  .object({
    gatewayResourceId: z.string().optional().describe("Gateway resource to be associated with the server."),
  })
  .strict();

const mutablePropertiesSchema = z
  .object({
    asAdministrators: administratorsSchema.optional(),
    backupBlobContainerUri: z.string().optional(),
    gatewayDetails: gatewayDetailsSchema.optional(),
    ipV4FirewallSettings: firewallSettingsSchema.optional(),
    querypoolConnectionMode: z.enum(["All", "ReadOnly"]).optional(),
  })
  .strict();

const serverBodySchema = z
  .object({
    location: z.string().min(1).describe("Location of the Analysis Services resource."),
    sku: skuSchema,
    tags: z.record(z.string()).optional(),
    properties: mutablePropertiesSchema.optional(),
  })
  .strict();

const updateParametersSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
    properties: mutablePropertiesSchema.optional(),
  })
  .strict();

const checkNameBodySchema = z
  .object({
    name: z
      .string()
      .min(3)
      .max(63)
      .regex(/^[a-z][a-z0-9]*$/)
      .optional()
      .describe("Name for checking availability."),
    type: z.string().optional().describe("The resource type of azure analysis services."),
  })
  .strict();

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    body: checkNameBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationLocationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    operationId: operationIdSchema,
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

const serverSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serverWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    body: serverBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serverWithUpdateBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    body: updateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
      name: "operations_list",
      description:
        "Lists all of the available Analysis Services REST API operations from GET /providers/Microsoft.AnalysisServices/operations.",
      method: "GET",
      path: "/providers/Microsoft.AnalysisServices/operations",
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_check_name_availability",
      description:
        "Checks whether an Analysis Services server name is available in the target location via POST checkNameAvailability.",
      method: "POST",
      path: `${LOCATION_BASE}/checkNameAvailability`,
      operationId: "Servers_CheckNameAvailability",
      inputSchema: locationSchemaInput,
      handler: (input) =>
        run(locationSchemaInput, input, async (parsed): Promise<CheckServerNameAvailabilityResult> =>
          client.serversCheckNameAvailability(
            { subscriptionId: parsed.subscriptionId, location: parsed.location },
            parsed.body as CheckServerNameAvailabilityParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_list_operation_results",
      description: "Lists the result of the specified long running operation in a location.",
      method: "GET",
      path: `${LOCATION_BASE}/operationresults/{operationId}`,
      operationId: "Servers_ListOperationResults",
      inputSchema: operationLocationSchema,
      handler: (input) =>
        run(operationLocationSchema, input, async (parsed): Promise<void> =>
          client.serversListOperationResults(
            {
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_list_operation_statuses",
      description: "Lists the status of the specified long running operation in a location.",
      method: "GET",
      path: `${LOCATION_BASE}/operationstatuses/{operationId}`,
      operationId: "Servers_ListOperationStatuses",
      inputSchema: operationLocationSchema,
      handler: (input) =>
        run(operationLocationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.serversListOperationStatuses(
            {
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              operationId: parsed.operationId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_list",
      description: "Lists all the Analysis Services servers for the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers",
      operationId: "Servers_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<AnalysisServicesServers> =>
          client.serversList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list_skus_for_new",
      description: "Lists eligible SKUs for the Analysis Services resource provider when creating a new server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus",
      operationId: "Servers_ListSkusForNew",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SkuEnumerationForNewResourceResult> =>
          client.serversListSkusForNew(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: "Gets all the Analysis Services servers for the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<AnalysisServicesServers> =>
          client.serversListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_delete",
      description: "Deletes the specified Analysis Services server (long running operation).",
      method: "DELETE",
      path: SERVER_BASE,
      operationId: "Servers_Delete",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<void> =>
          client.serversDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_get_details",
      description: "Gets details about the specified Analysis Services server.",
      method: "GET",
      path: SERVER_BASE,
      operationId: "Servers_GetDetails",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<AnalysisServicesServer> =>
          client.serversGetDetails(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_update",
      description: "Updates the current state of the specified Analysis Services server (long running operation).",
      method: "PATCH",
      path: SERVER_BASE,
      operationId: "Servers_Update",
      inputSchema: serverWithUpdateBodySchema,
      handler: (input) =>
        run(serverWithUpdateBodySchema, input, async (parsed): Promise<AnalysisServicesServer> =>
          client.serversUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            parsed.body as AnalysisServicesServerUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_create",
      description: "Provisions the specified Analysis Services server from the request configuration (long running).",
      method: "PUT",
      path: SERVER_BASE,
      operationId: "Servers_Create",
      inputSchema: serverWithBodySchema,
      handler: (input) =>
        run(serverWithBodySchema, input, async (parsed): Promise<AnalysisServicesServer> =>
          client.serversCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            parsed.body as AnalysisServicesServer,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_dissociate_gateway",
      description: "Dissociates a Unified Gateway associated with the Analysis Services server.",
      method: "POST",
      path: `${SERVER_BASE}/dissociateGateway`,
      operationId: "Servers_DissociateGateway",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<void> =>
          client.serversDissociateGateway(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_list_gateway_status",
      description: "Returns the gateway status of the specified Analysis Services server instance.",
      method: "POST",
      path: `${SERVER_BASE}/listGatewayStatus`,
      operationId: "Servers_ListGatewayStatus",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<GatewayListStatusLive> =>
          client.serversListGatewayStatus(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_resume",
      description: "Resumes operation of the specified Analysis Services server instance (long running operation).",
      method: "POST",
      path: `${SERVER_BASE}/resume`,
      operationId: "Servers_Resume",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<void> =>
          client.serversResume(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_list_skus_for_existing",
      description: "Lists eligible SKUs for an existing Analysis Services resource.",
      method: "GET",
      path: `${SERVER_BASE}/skus`,
      operationId: "Servers_ListSkusForExisting",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<SkuEnumerationForExistingResourceResult> =>
          client.serversListSkusForExisting(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_suspend",
      description: "Suspends operation of the specified Analysis Services server instance (long running operation).",
      method: "POST",
      path: `${SERVER_BASE}/suspend`,
      operationId: "Servers_Suspend",
      inputSchema: serverSchema,
      handler: (input) =>
        run(serverSchema, input, async (parsed): Promise<void> =>
          client.serversSuspend(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              serverName: parsed.serverName,
            },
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
