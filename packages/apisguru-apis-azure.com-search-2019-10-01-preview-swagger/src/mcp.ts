import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AdminKeyResult,
  type CheckNameAvailabilityOutput,
  type ClientOptions,
  type ListQueryKeysResult,
  type OperationListResult,
  type PrivateEndpointConnection,
  type QueryKey,
  type SearchService,
  type SearchServiceListResult,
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

/** Semantic MCP server exposing every operation of the Search RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-2019-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const ROOT = "/subscriptions/{subscriptionId}";
const SERVICES_PATH = `${ROOT}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices`;
const SERVICE_PATH = `${SERVICES_PATH}/{searchServiceName}`;
const CONNECTION_PATH = `${SERVICE_PATH}/privateEndpointConnections/{privateEndpointConnectionName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to use for each request, e.g. 2019-10-01-preview");

const clientRequestIdSchema = z
  .string()
  .uuid()
  .optional()
  .describe("A client-generated GUID identifying this request, sent as x-ms-client-request-id");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The unique identifier for a Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the current subscription");

const searchServiceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Azure Cognitive Search service associated with the resource group");

const privateEndpointConnectionNameSchema = z
  .string()
  .min(1)
  .describe("The name of the private endpoint connection to the Azure Cognitive Search service");

const identitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["None", "SystemAssigned"]),
  })
  .strict();

const ipRuleSchema = z
  .object({
    value: z.string().optional(),
  })
  .strict();

const networkRuleSetSchema = z
  .object({
    endpointAccess: z.enum(["Public", "Private"]).optional(),
    ipRules: z.array(ipRuleSchema).optional(),
  })
  .strict();

const privateLinkServiceConnectionStateSchema = z
  .object({
    actionsRequired: z.string().optional(),
    description: z.string().optional(),
    status: z.enum(["Pending", "Approved", "Rejected", "Disconnected"]).optional(),
  })
  .strict();

const privateEndpointConnectionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        privateEndpoint: z.object({ id: z.string().optional() }).strict().optional(),
        privateLinkServiceConnectionState: privateLinkServiceConnectionStateSchema.optional(),
      })
      .strict()
      .optional(),
    type: z.string().optional(),
  })
  .strict();

const searchServiceSchema = z
  .object({
    id: z.string().optional(),
    identity: identitySchema.optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        hostingMode: z.enum(["default", "highDensity"]).optional(),
        networkRuleSet: networkRuleSetSchema.optional(),
        partitionCount: z.number().int().min(1).max(12).optional(),
        privateEndpointConnections: z.array(privateEndpointConnectionSchema).optional(),
        provisioningState: z.enum(["succeeded", "provisioning", "failed"]).optional(),
        replicaCount: z.number().int().min(1).max(12).optional(),
        status: z
          .enum(["running", "provisioning", "deleting", "degraded", "disabled", "error"])
          .optional(),
        statusDetails: z.string().optional(),
      })
      .strict()
      .optional(),
    sku: z
      .object({
        name: z
          .enum([
            "free",
            "basic",
            "standard",
            "standard2",
            "standard3",
            "storage_optimized_l1",
            "storage_optimized_l2",
          ])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const checkNameAvailabilityInputSchema = z
  .object({
    name: z.string().min(1).describe("The Search service name to validate"),
    type: z.literal("searchServices").describe("The type of the resource whose name is validated"),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    clientRequestId: clientRequestIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const checkNameAvailabilitySchema = subscriptionSchema.extend({
  body: checkNameAvailabilityInputSchema,
});

const serviceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    searchServiceName: searchServiceNameSchema,
    clientRequestId: clientRequestIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const serviceBodySchema = serviceSchema.extend({
  body: searchServiceSchema,
});

const queryKeyCreateSchema = serviceSchema.extend({
  name: z.string().min(1).describe("The name of the new query API key"),
});

const queryKeyDeleteSchema = serviceSchema.extend({
  key: z.string().min(1).describe("The query key to be deleted, identified by value"),
});

const adminKeyRegenerateSchema = serviceSchema.extend({
  keyKind: z.enum(["primary", "secondary"]).describe("Specifies which key to regenerate"),
});

const connectionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    searchServiceName: searchServiceNameSchema,
    privateEndpointConnectionName: privateEndpointConnectionNameSchema,
    clientRequestId: clientRequestIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const connectionUpdateSchema = connectionSchema.extend({
  body: privateEndpointConnectionSchema,
});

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
  const service = (parsed: z.infer<typeof serviceSchema>): {
    subscriptionId: string;
    resourceGroupName: string;
    searchServiceName: string;
    clientRequestId: string | undefined;
    apiVersion: string | undefined;
  } => ({
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    searchServiceName: parsed.searchServiceName,
    clientRequestId: parsed.clientRequestId,
    apiVersion: parsed.apiVersion,
  });

  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available REST API operations of the Microsoft.Search provider from GET " +
        "/providers/Microsoft.Search/operations.",
      method: "GET",
      path: "/providers/Microsoft.Search/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "services_check_name_availability",
      description:
        "Checks whether the given Search service name is available for use from POST " +
        `${ROOT}/providers/Microsoft.Search/checkNameAvailability.`,
      method: "POST",
      path: `${ROOT}/providers/Microsoft.Search/checkNameAvailability`,
      operationId: "Services_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityOutput> =>
          client.servicesCheckNameAvailability({
            subscriptionId: parsed.subscriptionId,
            clientRequestId: parsed.clientRequestId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "services_list_by_subscription",
      description:
        "Gets a list of all Search services in the given subscription from GET " +
        `${ROOT}/providers/Microsoft.Search/searchServices.`,
      method: "GET",
      path: `${ROOT}/providers/Microsoft.Search/searchServices`,
      operationId: "Services_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SearchServiceListResult> =>
          client.servicesListBySubscription({
            subscriptionId: parsed.subscriptionId,
            clientRequestId: parsed.clientRequestId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "services_list_by_resource_group",
      description: "Gets a list of all Search services in the given resource group from GET " + `${SERVICES_PATH}.`,
      method: "GET",
      path: SERVICES_PATH,
      operationId: "Services_ListByResourceGroup",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<SearchServiceListResult> =>
          client.servicesListByResourceGroup(service(parsed))
        ),
    },
    {
      name: "services_create_or_update",
      description:
        "Creates or updates a Search service in the given resource group from PUT " + `${SERVICE_PATH}.`,
      method: "PUT",
      path: SERVICE_PATH,
      operationId: "Services_CreateOrUpdate",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed): Promise<SearchService> =>
          client.servicesCreateOrUpdate({ ...service(parsed), body: parsed.body })
        ),
    },
    {
      name: "services_update",
      description: "Updates an existing Search service in the given resource group from PATCH " + `${SERVICE_PATH}.`,
      method: "PATCH",
      path: SERVICE_PATH,
      operationId: "Services_Update",
      inputSchema: serviceBodySchema,
      handler: (input) =>
        run(serviceBodySchema, input, async (parsed): Promise<SearchService> =>
          client.servicesUpdate({ ...service(parsed), body: parsed.body })
        ),
    },
    {
      name: "services_get",
      description: "Gets the Search service with the given name in the given resource group from GET " + `${SERVICE_PATH}.`,
      method: "GET",
      path: SERVICE_PATH,
      operationId: "Services_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<SearchService> => client.servicesGet(service(parsed))),
    },
    {
      name: "services_delete",
      description:
        "Deletes a Search service in the given resource group, along with its associated resources, from DELETE " +
        `${SERVICE_PATH}.`,
      method: "DELETE",
      path: SERVICE_PATH,
      operationId: "Services_Delete",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<undefined> => {
          await client.servicesDelete(service(parsed));
          return undefined;
        }),
    },
    {
      name: "query_keys_create",
      description:
        "Generates a new query key for the specified Search service from POST " +
        `${SERVICE_PATH}/createQueryKey/{name}.`,
      method: "POST",
      path: `${SERVICE_PATH}/createQueryKey/{name}`,
      operationId: "QueryKeys_Create",
      inputSchema: queryKeyCreateSchema,
      handler: (input) =>
        run(queryKeyCreateSchema, input, async (parsed): Promise<QueryKey> =>
          client.queryKeysCreate({ ...service(parsed), name: parsed.name })
        ),
    },
    {
      name: "query_keys_delete",
      description: "Deletes the specified query key from DELETE " + `${SERVICE_PATH}/deleteQueryKey/{key}.`,
      method: "DELETE",
      path: `${SERVICE_PATH}/deleteQueryKey/{key}`,
      operationId: "QueryKeys_Delete",
      inputSchema: queryKeyDeleteSchema,
      handler: (input) =>
        run(queryKeyDeleteSchema, input, async (parsed): Promise<undefined> => {
          await client.queryKeysDelete({ ...service(parsed), key: parsed.key });
          return undefined;
        }),
    },
    {
      name: "admin_keys_get",
      description:
        "Gets the primary and secondary admin API keys for the specified Search service from POST " +
        `${SERVICE_PATH}/listAdminKeys.`,
      method: "POST",
      path: `${SERVICE_PATH}/listAdminKeys`,
      operationId: "AdminKeys_Get",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<AdminKeyResult> => client.adminKeysGet(service(parsed))),
    },
    {
      name: "query_keys_list_by_search_service",
      description: "Returns the list of query API keys for the given Search service from POST " + `${SERVICE_PATH}/listQueryKeys.`,
      method: "POST",
      path: `${SERVICE_PATH}/listQueryKeys`,
      operationId: "QueryKeys_ListBySearchService",
      inputSchema: serviceSchema,
      handler: (input) =>
        run(serviceSchema, input, async (parsed): Promise<ListQueryKeysResult> =>
          client.queryKeysListBySearchService(service(parsed))
        ),
    },
    {
      name: "admin_keys_regenerate",
      description:
        "Regenerates either the primary or secondary admin API key from POST " +
        `${SERVICE_PATH}/regenerateAdminKey/{keyKind}.`,
      method: "POST",
      path: `${SERVICE_PATH}/regenerateAdminKey/{keyKind}`,
      operationId: "AdminKeys_Regenerate",
      inputSchema: adminKeyRegenerateSchema,
      handler: (input) =>
        run(adminKeyRegenerateSchema, input, async (parsed): Promise<AdminKeyResult> =>
          client.adminKeysRegenerate({ ...service(parsed), keyKind: parsed.keyKind })
        ),
    },
    {
      name: "private_endpoint_connections_update",
      description: "Updates a private endpoint connection to the Search service from PUT " + `${CONNECTION_PATH}.`,
      method: "PUT",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Update",
      inputSchema: connectionUpdateSchema,
      handler: (input) =>
        run(connectionUpdateSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.privateEndpointConnectionsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            searchServiceName: parsed.searchServiceName,
            privateEndpointConnectionName: parsed.privateEndpointConnectionName,
            clientRequestId: parsed.clientRequestId,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "private_endpoint_connections_get",
      description: "Gets the details of a private endpoint connection to the Search service from GET " + `${CONNECTION_PATH}.`,
      method: "GET",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Get",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(connectionSchema, input, async (parsed): Promise<PrivateEndpointConnection> =>
          client.privateEndpointConnectionsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            searchServiceName: parsed.searchServiceName,
            privateEndpointConnectionName: parsed.privateEndpointConnectionName,
            clientRequestId: parsed.clientRequestId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "private_endpoint_connections_delete",
      description:
        "Disconnects the private endpoint connection and deletes it from the Search service from DELETE " +
        `${CONNECTION_PATH}.`,
      method: "DELETE",
      path: CONNECTION_PATH,
      operationId: "PrivateEndpointConnections_Delete",
      inputSchema: connectionSchema,
      handler: (input) =>
        run(
          connectionSchema,
          input,
          async (parsed): Promise<PrivateEndpointConnection | undefined> =>
            client.privateEndpointConnectionsDelete({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
              privateEndpointConnectionName: parsed.privateEndpointConnectionName,
              clientRequestId: parsed.clientRequestId,
              apiVersion: parsed.apiVersion,
            })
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
