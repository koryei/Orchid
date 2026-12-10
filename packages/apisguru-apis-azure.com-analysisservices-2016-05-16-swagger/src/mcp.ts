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

/** Semantic MCP server exposing every operation of the Azure Analysis Services Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-analysisservices-2016-05-16-swagger";
const SERVER_VERSION = "0.0.1";

const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.AnalysisServices";
const SERVER_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers/{serverName}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2016-05-16)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Azure Resource group of which a given Analysis Services server is part");

const serverNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z][a-z0-9]*$/)
  .describe("The name of the Analysis Services server");

const locationSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/)
  .describe("The region name which the operation will lookup into");

const operationIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The target operation Id");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("Name of the SKU level"),
    tier: z.enum(["Development", "Basic", "Standard"]).optional().describe("The Azure pricing tier"),
  })
  .strict();

const administratorsSchema = z
  .object({
    members: z.array(z.string().email()).optional().describe("An array of administrator user identities"),
  })
  .strict();

const mutablePropertiesSchema = z
  .object({
    asAdministrators: administratorsSchema.optional(),
    backupBlobContainerUri: z.string().min(1).optional().describe("The container URI of backup blob"),
  })
  .strict();

const serverSchema = z
  .object({
    location: z.string().min(1).describe("Location of the Analysis Services resource"),
    sku: skuSchema,
    tags: z.record(z.string()).optional().describe("Key-value pairs of additional provisioning properties"),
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

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serverSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    name: z
      .string()
      .min(3)
      .max(63)
      .regex(/^[a-z][a-z0-9]*$/)
      .optional()
      .describe("Name for checking availability"),
    type: z.string().min(1).optional().describe("The resource type of azure analysis services"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    operationId: operationIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    server: serverSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const updateServerSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    serverName: serverNameSchema,
    parameters: updateParametersSchema,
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
      name: "servers_check_name_availability",
      description: "Check the name availability in the target location.",
      method: "POST",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/checkNameAvailability`,
      operationId: "Servers_CheckNameAvailability",
      inputSchema: checkNameSchema,
      handler: (input) =>
        run(checkNameSchema, input, async (parsed): Promise<CheckServerNameAvailabilityResult> => {
          const body: CheckServerNameAvailabilityParameters = {
            name: parsed.name,
            type: parsed.type,
          };
          return client.checkNameAvailability(parsed.location, body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "servers_list_operation_results",
      description: "List the result of the specified operation.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/operationresults/{operationId}`,
      operationId: "Servers_ListOperationResults",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<unknown> =>
          client.listOperationResults(
            { location: parsed.location, operationId: parsed.operationId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_list_operation_statuses",
      description: "List the status of the specified operation.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/locations/{location}/operationstatuses/{operationId}`,
      operationId: "Servers_ListOperationStatuses",
      inputSchema: operationSchema,
      handler: (input) =>
        run(operationSchema, input, async (parsed): Promise<OperationStatus> =>
          client.listOperationStatuses(
            { location: parsed.location, operationId: parsed.operationId },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "servers_list",
      description: "Lists all the Analysis Services servers for the given subscription.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/servers`,
      operationId: "Servers_List",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<AnalysisServicesServers> =>
          client.listServers({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list_skus_for_new",
      description: "Lists eligible SKUs for the Analysis Services resource provider.",
      method: "GET",
      path: `${SUBSCRIPTION_BASE}/skus`,
      operationId: "Servers_ListSkusForNew",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<SkuEnumerationForNewResourceResult> =>
          client.listSkusForNew({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_list_by_resource_group",
      description: "Gets all the Analysis Services servers for the given resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AnalysisServices/servers",
      operationId: "Servers_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<AnalysisServicesServers> =>
          client.listByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "servers_delete",
      description: "Deletes the specified Analysis Services server (long running operation).",
      method: "DELETE",
      path: SERVER_BASE,
      operationId: "Servers_Delete",
      inputSchema: serverSchemaInput,
      handler: (input) =>
        run(serverSchemaInput, input, async (parsed): Promise<null> => {
          await client.deleteServer(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "servers_get_details",
      description: "Gets details about the specified Analysis Services server.",
      method: "GET",
      path: SERVER_BASE,
      operationId: "Servers_GetDetails",
      inputSchema: serverSchemaInput,
      handler: (input) =>
        run(serverSchemaInput, input, async (parsed): Promise<AnalysisServicesServer> =>
          client.getDetails(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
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
      inputSchema: updateServerSchema,
      handler: (input) =>
        run(updateServerSchema, input, async (parsed): Promise<AnalysisServicesServer> => {
          const parameters: AnalysisServicesServerUpdateParameters = parsed.parameters;
          return client.update(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            parameters,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "servers_create",
      description: "Provisions the specified Analysis Services server (long running operation).",
      method: "PUT",
      path: SERVER_BASE,
      operationId: "Servers_Create",
      inputSchema: createServerSchema,
      handler: (input) =>
        run(createServerSchema, input, async (parsed): Promise<AnalysisServicesServer> => {
          const body: AnalysisServicesServer = parsed.server;
          return client.create(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "servers_resume",
      description: "Resumes operation of the specified Analysis Services server instance (long running operation).",
      method: "POST",
      path: `${SERVER_BASE}/resume`,
      operationId: "Servers_Resume",
      inputSchema: serverSchemaInput,
      handler: (input) =>
        run(serverSchemaInput, input, async (parsed): Promise<null> => {
          await client.resume(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "servers_list_skus_for_existing",
      description: "Lists eligible SKUs for an Analysis Services resource.",
      method: "GET",
      path: `${SERVER_BASE}/skus`,
      operationId: "Servers_ListSkusForExisting",
      inputSchema: serverSchemaInput,
      handler: (input) =>
        run(serverSchemaInput, input, async (parsed): Promise<SkuEnumerationForExistingResourceResult> =>
          client.listSkusForExisting(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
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
      inputSchema: serverSchemaInput,
      handler: (input) =>
        run(serverSchemaInput, input, async (parsed): Promise<null> => {
          await client.suspend(
            { resourceGroupName: parsed.resourceGroupName, serverName: parsed.serverName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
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
