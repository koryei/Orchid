import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Azure Search Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-search-2015-08-19-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z.string().min(1).describe("The unique identifier for a Microsoft Azure subscription.");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the resource group within the current subscription.");
const searchServiceName = z
  .string()
  .min(1)
  .describe("The name of the Azure Search service associated with the specified resource group.");
const clientRequestId = z
  .string()
  .uuid()
  .optional()
  .describe("A client-generated GUID value that identifies this request.");
const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Overrides the api-version query parameter, defaults to 2015-08-19.");
const requestOptions = {
  clientRequestId,
  apiVersion,
};

const subscriptionPath = { subscriptionId };
const groupPath = { subscriptionId, resourceGroupName };
const servicePath = { subscriptionId, resourceGroupName, searchServiceName };

const identitySchema = z
  .object({
    principalId: z.string().optional(),
    tenantId: z.string().optional(),
    type: z.enum(["None", "SystemAssigned"]),
  })
  .strict();

const searchServicePropertiesSchema = z
  .object({
    hostingMode: z.enum(["default", "highDensity"]).optional(),
    partitionCount: z.number().int().min(1).max(12).optional(),
    provisioningState: z.enum(["succeeded", "provisioning", "failed"]).optional(),
    replicaCount: z.number().int().min(1).max(12).optional(),
    status: z
      .enum(["running", "provisioning", "deleting", "degraded", "disabled", "error"])
      .optional(),
    statusDetails: z.string().optional(),
  })
  .strict();

const skuSchema = z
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
  .strict();

const searchServiceSchema = z
  .object({
    id: z.string().optional(),
    identity: identitySchema.optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    properties: searchServicePropertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
  })
  .strict();

const operationsListSchema = z.object({ ...requestOptions }).strict();

const checkNameAvailabilitySchema = z
  .object({
    ...subscriptionPath,
    name: z
      .string()
      .min(1)
      .describe("The Search service name to validate; must be globally unique."),
    resourceType: z
      .literal("searchServices")
      .optional()
      .describe("The type of the resource whose name is validated; always searchServices."),
    ...requestOptions,
  })
  .strict();

const listBySubscriptionSchema = z.object({ ...subscriptionPath, ...requestOptions }).strict();

const listByResourceGroupSchema = z.object({ ...groupPath, ...requestOptions }).strict();

const serviceOnlySchema = z.object({ ...servicePath, ...requestOptions }).strict();

const serviceWithBodySchema = z
  .object({
    ...servicePath,
    body: searchServiceSchema.describe("The definition of the Search service."),
    ...requestOptions,
  })
  .strict();

const queryKeyCreateSchema = z
  .object({
    ...servicePath,
    name: z.string().min(1).describe("The name of the new query API key."),
    ...requestOptions,
  })
  .strict();

const queryKeyDeleteSchema = z
  .object({
    ...servicePath,
    key: z.string().min(1).describe("The query key value to be deleted."),
    ...requestOptions,
  })
  .strict();

const adminKeyRegenerateSchema = z
  .object({
    ...servicePath,
    keyKind: z.enum(["primary", "secondary"]).describe("Specifies which key to regenerate."),
    ...requestOptions,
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

function options(parsed: {
  clientRequestId?: string | undefined;
  apiVersion?: string | undefined;
}): { clientRequestId?: string; apiVersion?: string } {
  const out: { clientRequestId?: string; apiVersion?: string } = {};
  if (parsed.clientRequestId !== undefined) {
    out.clientRequestId = parsed.clientRequestId;
  }
  if (parsed.apiVersion !== undefined) {
    out.apiVersion = parsed.apiVersion;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available REST API operations of the Microsoft.Search provider (GET /providers/Microsoft.Search/operations).",
      method: "GET",
      path: "/providers/Microsoft.Search/operations",
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed) => client.operationsList(options(parsed))),
    },
    {
      name: "services_check_name_availability",
      description:
        "Checks whether the given Search service name is available for use; names must be globally unique (POST /subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability",
      operationId: "Services_CheckNameAvailability",
      inputSchema: checkNameAvailabilitySchema,
      handler: (input) =>
        run(checkNameAvailabilitySchema, input, async (parsed) =>
          client.servicesCheckNameAvailability(
            { subscriptionId: parsed.subscriptionId },
            { name: parsed.name, type: parsed.resourceType ?? "searchServices" },
            options(parsed)
          )
        ),
    },
    {
      name: "services_list_by_subscription",
      description:
        "Gets a list of all Search services in the given subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.Search/searchServices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Search/searchServices",
      operationId: "Services_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed) =>
          client.servicesListBySubscription({ subscriptionId: parsed.subscriptionId }, options(parsed))
        ),
    },
    {
      name: "services_list_by_resource_group",
      description:
        "Gets a list of all Search services in the given resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices",
      operationId: "Services_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed) =>
          client.servicesListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            options(parsed)
          )
        ),
    },
    {
      name: "services_delete",
      description:
        "Deletes a Search service in the given resource group along with its associated resources (DELETE .../searchServices/{searchServiceName}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
      operationId: "Services_Delete",
      inputSchema: serviceOnlySchema,
      handler: (input) =>
        run(serviceOnlySchema, input, async (parsed) => {
          await client.servicesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
            },
            options(parsed)
          );
          return { deleted: true, searchServiceName: parsed.searchServiceName };
        }),
    },
    {
      name: "services_get",
      description:
        "Gets the Search service with the given name in the given resource group (GET .../searchServices/{searchServiceName}).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
      operationId: "Services_Get",
      inputSchema: serviceOnlySchema,
      handler: (input) =>
        run(serviceOnlySchema, input, async (parsed) =>
          client.servicesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
            },
            options(parsed)
          )
        ),
    },
    {
      name: "services_update",
      description:
        "Updates an existing Search service in the given resource group (PATCH .../searchServices/{searchServiceName}).",
      method: "PATCH",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
      operationId: "Services_Update",
      inputSchema: serviceWithBodySchema,
      handler: (input) =>
        run(serviceWithBodySchema, input, async (parsed) =>
          client.servicesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
            },
            parsed.body,
            options(parsed)
          )
        ),
    },
    {
      name: "services_create_or_update",
      description:
        "Creates or updates a Search service in the given resource group; existing properties are replaced (PUT .../searchServices/{searchServiceName}).",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}",
      operationId: "Services_CreateOrUpdate",
      inputSchema: serviceWithBodySchema,
      handler: (input) =>
        run(serviceWithBodySchema, input, async (parsed) =>
          client.servicesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
            },
            parsed.body,
            options(parsed)
          )
        ),
    },
    {
      name: "query_keys_create",
      description:
        "Generates a new query key for the specified Search service; up to 50 query keys per service (POST .../createQueryKey/{name}).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/createQueryKey/{name}",
      operationId: "QueryKeys_Create",
      inputSchema: queryKeyCreateSchema,
      handler: (input) =>
        run(queryKeyCreateSchema, input, async (parsed) =>
          client.queryKeysCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
              name: parsed.name,
            },
            options(parsed)
          )
        ),
    },
    {
      name: "query_keys_delete",
      description:
        "Deletes the specified query key; query keys are identified by value, not by name (DELETE .../deleteQueryKey/{key}).",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/deleteQueryKey/{key}",
      operationId: "QueryKeys_Delete",
      inputSchema: queryKeyDeleteSchema,
      handler: (input) =>
        run(queryKeyDeleteSchema, input, async (parsed) => {
          await client.queryKeysDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
              key: parsed.key,
            },
            options(parsed)
          );
          return { deleted: true };
        }),
    },
    {
      name: "admin_keys_get",
      description:
        "Gets the primary and secondary admin API keys for the specified Azure Search service (POST .../listAdminKeys).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listAdminKeys",
      operationId: "AdminKeys_Get",
      inputSchema: serviceOnlySchema,
      handler: (input) =>
        run(serviceOnlySchema, input, async (parsed) =>
          client.adminKeysGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
            },
            options(parsed)
          )
        ),
    },
    {
      name: "query_keys_list_by_search_service",
      description:
        "Returns the list of query API keys for the given Azure Search service (GET .../listQueryKeys).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/listQueryKeys",
      operationId: "QueryKeys_ListBySearchService",
      inputSchema: serviceOnlySchema,
      handler: (input) =>
        run(serviceOnlySchema, input, async (parsed) =>
          client.queryKeysListBySearchService(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
            },
            options(parsed)
          )
        ),
    },
    {
      name: "admin_keys_regenerate",
      description:
        "Regenerates either the primary or secondary admin API key; only one key at a time (POST .../regenerateAdminKey/{keyKind}).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/regenerateAdminKey/{keyKind}",
      operationId: "AdminKeys_Regenerate",
      inputSchema: adminKeyRegenerateSchema,
      handler: (input) =>
        run(adminKeyRegenerateSchema, input, async (parsed) =>
          client.adminKeysRegenerate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              searchServiceName: parsed.searchServiceName,
              keyKind: parsed.keyKind,
            },
            options(parsed)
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

export type { ClientOptions };
