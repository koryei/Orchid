import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalysisServicesServer,
  type AnalysisServicesServerUpdateParameters,
  type CheckServerNameAvailabilityParameters,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the Azure Analysis Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-analysisservices-2017-08-01-beta-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("A unique identifier for a Microsoft Azure subscription");

const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("The name of the Azure Resource group of which a given Analysis Services server is part");

const serverName = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z][a-z0-9]*$/, "must match ^[a-z][a-z0-9]*$")
  .describe("The name of the Analysis Services server (3-63 lowercase alphanumeric characters)");

const location = z
  .string()
  .min(1)
  .describe("The region name which the operation will lookup into, e.g. West US");

const operationIdParam = z.string().min(1).describe("The target operation Id");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("Name of the SKU level"),
    tier: z.enum(["Development", "Basic", "Standard"]).optional().describe("The Azure pricing tier"),
    capacity: z
      .number()
      .int()
      .min(1)
      .max(8)
      .optional()
      .describe("The number of instances in the read only query pool"),
  })
  .strict();

const mutablePropertiesSchema = z
  .object({
    asAdministrators: z
      .object({ members: z.array(z.string()).optional() })
      .strict()
      .optional()
      .describe("An array of administrator user identities"),
    backupBlobContainerUri: z.string().optional().describe("The SAS container URI to the backup container"),
    gatewayDetails: z
      .object({
        gatewayResourceId: z.string().optional(),
        gatewayObjectId: z.string().optional(),
        dmtsClusterUri: z.string().optional(),
      })
      .strict()
      .optional(),
    ipV4FirewallSettings: z
      .object({
        enablePowerBIService: z.boolean().optional(),
        firewallRules: z
          .array(
            z
              .object({
                firewallRuleName: z.string().optional(),
                rangeStart: z.string().optional(),
                rangeEnd: z.string().optional(),
              })
              .strict()
          )
          .optional(),
      })
      .strict()
      .optional(),
    querypoolConnectionMode: z.enum(["All", "ReadOnly"]).optional(),
  })
  .strict();

const serverBodySchema = z
  .object({
    location: z.string().min(1).describe("Location of the Analysis Services resource"),
    sku: skuSchema,
    tags: z.record(z.string()).optional(),
    properties: mutablePropertiesSchema.optional(),
  })
  .strict();

const serverListSchema = z.object({ subscriptionId: subscriptionId.optional() }).strict();
const serverScopedSchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    serverName,
  })
  .strict();
const locationScopedSchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    location,
  })
  .strict();
const operationScopedSchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    location,
    operationId: operationIdParam,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? { ok: true });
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
      description: "Lists all of the available consumption REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.AnalysisServices/operations",
      operationId: "Operations_List",
      inputSchema: z.object({}).strict(),
      handler: (input) => run(z.object({}).strict(), input, async () => client.operationsList()),
    },
    {
      name: "servers_check_name_availability",
      description: "Check the name availability in the target location.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/checkNameAvailability",
      operationId: "Servers_CheckNameAvailability",
      inputSchema: locationScopedSchema
        .extend({
          body: z
            .object({
              name: serverName.optional(),
              type: z.string().optional(),
            })
            .strict()
            .describe("Contains the information used to provision the Analysis Services server"),
        })
        .strict(),
      handler: (input) =>
        run(
          locationScopedSchema.extend({
            body: z.object({ name: serverName.optional(), type: z.string().optional() }).strict(),
          }),
          input,
          async (parsed) =>
            client.serversCheckNameAvailability(
              parsed.location,
              parsed.body as CheckServerNameAvailabilityParameters,
              { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "servers_list_operation_results",
      description: "List the result of the specified operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationresults/{operationId}",
      operationId: "Servers_ListOperationResults",
      inputSchema: operationScopedSchema,
      handler: (input) =>
        run(operationScopedSchema, input, async (parsed) => {
          await client.serversListOperationResults(parsed.location, parsed.operationId, {
            subscriptionId: parsed.subscriptionId,
          });
          return { ok: true };
        }),
    },
    {
      name: "servers_list_operation_statuses",
      description: "List the status of operation.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/locations/{location}/operationstatuses/{operationId}",
      operationId: "Servers_ListOperationStatuses",
      inputSchema: operationScopedSchema,
      handler: (input) =>
        run(operationScopedSchema, input, async (parsed) =>
          client.serversListOperationStatuses(parsed.location, parsed.operationId, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "servers_list",
      description: "Lists all the Analysis Services servers for the given subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/servers",
      operationId: "Servers_List",
      inputSchema: serverListSchema,
      handler: (input) =>
        run(serverListSchema, input, async (parsed) =>
          client.serversList({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "servers_list_skus_for_new",
      description: "Lists eligible SKUs for Analysis Services resource provider.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices/skus",
      operationId: "Servers_ListSkusForNew",
      inputSchema: serverListSchema,
      handler: (input) =>
        run(serverListSchema, input, async (parsed) =>
          client.serversListSkusForNew({ subscriptionId: parsed.subscriptionId })
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: "Gets all the Analysis Services servers for the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: z
        .object({ subscriptionId: subscriptionId.optional(), resourceGroupName })
        .strict(),
      handler: (input) =>
        run(
          z.object({ subscriptionId: subscriptionId.optional(), resourceGroupName }).strict(),
          input,
          async (parsed) =>
            client.serversListByResourceGroup(parsed.resourceGroupName, {
              subscriptionId: parsed.subscriptionId,
            })
        ),
    },
    {
      name: "servers_delete",
      description: "Deletes the specified Analysis Services server.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      operationId: "Servers_Delete",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(serverScopedSchema, input, async (parsed) => {
          await client.serversDelete(parsed.resourceGroupName, parsed.serverName, {
            subscriptionId: parsed.subscriptionId,
          });
          return { ok: true };
        }),
    },
    {
      name: "servers_get_details",
      description: "Gets details about the specified Analysis Services server.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      operationId: "Servers_GetDetails",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(serverScopedSchema, input, async (parsed) =>
          client.serversGetDetails(parsed.resourceGroupName, parsed.serverName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "servers_update",
      description: "Updates the current state of the specified Analysis Services server.",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      operationId: "Servers_Update",
      inputSchema: serverScopedSchema
        .extend({
          body: z
            .object({
              sku: skuSchema.optional(),
              tags: z.record(z.string()).optional(),
              properties: mutablePropertiesSchema.optional(),
            })
            .strict()
            .describe("Request object that contains the updated information for the server"),
        })
        .strict(),
      handler: (input) =>
        run(
          serverScopedSchema.extend({
            body: z
              .object({
                sku: skuSchema.optional(),
                tags: z.record(z.string()).optional(),
                properties: mutablePropertiesSchema.optional(),
              })
              .strict(),
          }),
          input,
          async (parsed) =>
            client.serversUpdate(
              parsed.resourceGroupName,
              parsed.serverName,
              parsed.body as AnalysisServicesServerUpdateParameters,
              { subscriptionId: parsed.subscriptionId }
            )
        ),
    },
    {
      name: "servers_create",
      description:
        "Provisions the specified Analysis Services server based on the configuration specified in the request.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}",
      operationId: "Servers_Create",
      inputSchema: serverScopedSchema.extend({ body: serverBodySchema }).strict(),
      handler: (input) =>
        run(serverScopedSchema.extend({ body: serverBodySchema }), input, async (parsed) =>
          client.serversCreate(
            parsed.resourceGroupName,
            parsed.serverName,
            parsed.body as AnalysisServicesServer,
            { subscriptionId: parsed.subscriptionId }
          )
        ),
    },
    {
      name: "servers_dissociate_gateway",
      description: "Dissociates a Unified Gateway associated with the server.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/dissociateGateway",
      operationId: "Servers_DissociateGateway",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(serverScopedSchema, input, async (parsed) => {
          await client.serversDissociateGateway(parsed.resourceGroupName, parsed.serverName, {
            subscriptionId: parsed.subscriptionId,
          });
          return { ok: true };
        }),
    },
    {
      name: "servers_list_gateway_status",
      description: "Return the gateway status of the specified Analysis Services server instance.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/listGatewayStatus",
      operationId: "Servers_ListGatewayStatus",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(serverScopedSchema, input, async (parsed) =>
          client.serversListGatewayStatus(parsed.resourceGroupName, parsed.serverName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "servers_resume",
      description: "Resumes operation of the specified Analysis Services server instance.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/resume",
      operationId: "Servers_Resume",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(serverScopedSchema, input, async (parsed) => {
          await client.serversResume(parsed.resourceGroupName, parsed.serverName, {
            subscriptionId: parsed.subscriptionId,
          });
          return { ok: true };
        }),
    },
    {
      name: "servers_list_skus_for_existing",
      description: "Lists eligible SKUs for an Analysis Services resource.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/skus",
      operationId: "Servers_ListSkusForExisting",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(serverScopedSchema, input, async (parsed) =>
          client.serversListSkusForExisting(parsed.resourceGroupName, parsed.serverName, {
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "servers_suspend",
      description: "Suspends operation of the specified Analysis Services server instance.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}/suspend",
      operationId: "Servers_Suspend",
      inputSchema: serverScopedSchema,
      handler: (input) =>
        run(serverScopedSchema, input, async (parsed) => {
          await client.serversSuspend(parsed.resourceGroupName, parsed.serverName, {
            subscriptionId: parsed.subscriptionId,
          });
          return { ok: true };
        }),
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
