import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Collection,
  type GraphQLResponse,
  type JsonObject,
  type Tag,
  type Task,
} from "./client";
import { checkJsonBounds, isUnsafeKey, MAX_FIELD_LENGTH, MAX_OBJECT_ENTRIES, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Catalog Inventory API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-redhat.com-catalog_inventory-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const boundedText = z.string().max(MAX_FIELD_LENGTH);
const finiteNumber = z.number().finite();

/** A record key that cannot pollute `Object.prototype`. */
const safeKey = z
  .string()
  .max(64)
  .refine((key) => !isUnsafeKey(key), "unsafe key rejected");

/**
 * Record schema with hostile-input guards: bounded key length and entry count,
 * no prototype-pollution keys, and no oversized or deeply nested payload.
 */
function safeRecord<Value extends z.ZodTypeAny>(value: Value): z.ZodType<Record<string, z.infer<Value>>> {
  return z
    .record(safeKey, value)
    .refine((record) => Object.keys(record).length <= MAX_OBJECT_ENTRIES, `too many entries (max ${MAX_OBJECT_ENTRIES})`)
    .refine((record) => Object.getPrototypeOf(record) === Object.prototype, "unsafe key rejected")
    .refine((record) => checkJsonBounds(record) === null, "payload too large or too deeply nested");
}

const jsonObjectSchema = safeRecord(z.unknown()).describe("Arbitrary JSON object");

const filterSchema = safeRecord(z.union([boundedText, finiteNumber, z.boolean()]))
  .optional()
  .describe("Filter for querying collections, e.g. { name: 'my-source' }");

const sortBySchema = safeRecord(z.union([boundedText, finiteNumber, z.boolean()]))
  .optional()
  .describe("Attribute and direction to sort by, e.g. { created_at: 'desc' }");

const listShape = {
  limit: z
    .number()
    .finite()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("The numbers of items to return per page (1-1000, default 100)"),
  offset: z.number().finite().int().min(0).optional().describe("The number of items to skip before collecting results"),
  filter: filterSchema,
  sortBy: sortBySchema,
};

const idSchema = z
  .string()
  .max(32)
  .regex(/^\d+$/, "resource id must be numeric")
  .describe("Numeric ID of the resource");

const uuidSchema = z
  .string()
  .max(36)
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "task id must be a UUID")
  .describe("UUID of the task");

const tagSchema = z.object({ tag: boundedText.optional() }).strict().describe("A single inventory tag");

const listSchema = z.object(listShape).strict();

const listByIdSchema = z.object({ id: idSchema, ...listShape }).strict();

const showSchema = z.object({ id: idSchema }).strict();

const taskIdSchema = z.object({ id: uuidSchema }).strict();

const tagBodySchema = z
  .object({ id: idSchema, tags: z.array(tagSchema).min(1).max(MAX_OBJECT_ENTRIES) })
  .strict()
  .refine((body) => checkJsonBounds(body) === null, "payload too large or too deeply nested");

const graphQLSchema = z
  .object({
    query: boundedText.min(1).describe("The GraphQL query"),
    operationName: boundedText.optional().describe("Which named operation to execute when the query has several"),
    variables: jsonObjectSchema.nullable().optional().describe("Optional query variables"),
  })
  .strict();

const appliedTagsSchema = z.object({ id: idSchema, serviceParameters: jsonObjectSchema.optional() }).strict();

const orderSchema = z
  .object({
    id: idSchema,
    serviceParameters: jsonObjectSchema.optional().describe("JSON object with provisioning parameters"),
    providerControlParameters: jsonObjectSchema.optional().describe("Provider specific parameters"),
    servicePlanId: z.string().max(32).regex(/^\d+$/).optional().describe("ID of the service plan to order"),
  })
  .strict();

const taskUpdateSchema = z
  .object({
    id: uuidSchema,
    name: boundedText.optional(),
    message: boundedText.optional(),
    state: z.enum(["pending", "queued", "running", "timedout", "completed"]).optional(),
    status: z.enum(["ok", "warn", "unchanged", "error"]).optional(),
    type: boundedText.optional(),
    output: jsonObjectSchema.optional(),
  })
  .strict();

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

interface ListInput {
  limit?: number;
  offset?: number;
  filter?: Record<string, string | number | boolean>;
  sortBy?: Record<string, string | number | boolean>;
}

function listParams(input: ListInput): ListInput {
  return { limit: input.limit, offset: input.offset, filter: input.filter, sortBy: input.sortBy };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listTool = (
    name: string,
    description: string,
    path: string,
    operationId: string,
    call: (id: string, params: ListInput) => Promise<unknown>
  ): McpTool => {
    const hasId = path.includes("{id}");
    const schema = hasId ? listByIdSchema : listSchema;
    return {
      name,
      description,
      method: "GET",
      path,
      operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed) => {
          const record = parsed as ListInput & { id?: string };
          return call(record.id ?? "", listParams(record));
        }),
    };
  };

  const showTool = (
    name: string,
    description: string,
    path: string,
    operationId: string,
    call: (id: string) => Promise<unknown>
  ): McpTool => ({
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema: showSchema,
    handler: (input) => run(showSchema, input, async (parsed) => call(parsed.id)),
  });

  return [
    {
      name: "post_graphql",
      description: "Perform a GraphQL query against the catalog inventory graph (POST /graphql).",
      method: "POST",
      path: "/graphql",
      operationId: "postGraphQL",
      inputSchema: graphQLSchema,
      handler: (input) =>
        run(graphQLSchema, input, async (parsed): Promise<GraphQLResponse> =>
          client.postGraphQL({
            query: parsed.query,
            operationName: parsed.operationName,
            variables: parsed.variables,
          })
        ),
    },
    {
      name: "get_documentation",
      description: "Return this API document in JSON format (GET /openapi.json).",
      method: "GET",
      path: "/openapi.json",
      operationId: "getDocumentation",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<JsonObject> => client.getDocumentation()),
    },
    listTool(
      "list_service_credential_types",
      "List ServiceCredentialTypes with pagination, filtering and sorting (GET /service_credential_types).",
      "/service_credential_types",
      "listServiceCredentialTypes",
      (_id, params) => client.listServiceCredentialTypes(params)
    ),
    showTool(
      "show_service_credential_type",
      "Show an existing ServiceCredentialType by id (GET /service_credential_types/{id}).",
      "/service_credential_types/{id}",
      "showServiceCredentialType",
      (id) => client.showServiceCredentialType(id)
    ),
    listTool(
      "list_service_credentials",
      "List ServiceCredentials with pagination, filtering and sorting (GET /service_credentials).",
      "/service_credentials",
      "listServiceCredentials",
      (_id, params) => client.listServiceCredentials(params)
    ),
    showTool(
      "show_service_credential",
      "Show an existing ServiceCredential by id (GET /service_credentials/{id}).",
      "/service_credentials/{id}",
      "showServiceCredential",
      (id) => client.showServiceCredential(id)
    ),
    listTool(
      "list_service_instances",
      "List ServiceInstances with pagination, filtering and sorting (GET /service_instances).",
      "/service_instances",
      "listServiceInstances",
      (_id, params) => client.listServiceInstances(params)
    ),
    showTool(
      "show_service_instance",
      "Show an existing ServiceInstance by id (GET /service_instances/{id}).",
      "/service_instances/{id}",
      "showServiceInstance",
      (id) => client.showServiceInstance(id)
    ),
    listTool(
      "list_service_inventories",
      "List ServiceInventories with pagination, filtering and sorting (GET /service_inventories).",
      "/service_inventories",
      "listServiceInventories",
      (_id, params) => client.listServiceInventories(params)
    ),
    showTool(
      "show_service_inventory",
      "Show an existing ServiceInventory by id (GET /service_inventories/{id}).",
      "/service_inventories/{id}",
      "showServiceInventory",
      (id) => client.showServiceInventory(id)
    ),
    {
      name: "tag_service_inventory",
      description: "Tag a ServiceInventory with a list of tags (POST /service_inventories/{id}/tag).",
      method: "POST",
      path: "/service_inventories/{id}/tag",
      operationId: "tagServiceInventory",
      inputSchema: tagBodySchema,
      handler: (input) =>
        run(tagBodySchema, input, async (parsed): Promise<readonly Tag[]> =>
          client.tagServiceInventory(parsed.id, parsed.tags)
        ),
    },
    listTool(
      "list_service_inventory_tags",
      "List Tags for a ServiceInventory (GET /service_inventories/{id}/tags).",
      "/service_inventories/{id}/tags",
      "listServiceInventoryTags",
      (id, params) => client.listServiceInventoryTags(id, params)
    ),
    {
      name: "untag_service_inventory",
      description: "Remove tags from a ServiceInventory (POST /service_inventories/{id}/untag).",
      method: "POST",
      path: "/service_inventories/{id}/untag",
      operationId: "untagServiceInventory",
      inputSchema: tagBodySchema,
      handler: (input) =>
        run(tagBodySchema, input, async (parsed): Promise<void> =>
          client.untagServiceInventory(parsed.id, parsed.tags)
        ),
    },
    listTool(
      "list_service_offering_nodes",
      "List ServiceOfferingNodes with pagination, filtering and sorting (GET /service_offering_nodes).",
      "/service_offering_nodes",
      "listServiceOfferingNodes",
      (_id, params) => client.listServiceOfferingNodes(params)
    ),
    showTool(
      "show_service_offering_node",
      "Show an existing ServiceOfferingNode by id (GET /service_offering_nodes/{id}).",
      "/service_offering_nodes/{id}",
      "showServiceOfferingNode",
      (id) => client.showServiceOfferingNode(id)
    ),
    listTool(
      "list_service_offerings",
      "List ServiceOfferings with pagination, filtering and sorting (GET /service_offerings).",
      "/service_offerings",
      "listServiceOfferings",
      (_id, params) => client.listServiceOfferings(params)
    ),
    showTool(
      "show_service_offering",
      "Show an existing ServiceOffering by id (GET /service_offerings/{id}).",
      "/service_offerings/{id}",
      "showServiceOffering",
      (id) => client.showServiceOffering(id)
    ),
    {
      name: "applied_inventories_tags_for_service_offering",
      description:
        "Compute the ServiceInventories tags for a ServiceOffering given provider parameters (POST /service_offerings/{id}/applied_inventories_tags).",
      method: "POST",
      path: "/service_offerings/{id}/applied_inventories_tags",
      operationId: "appliedInventoriesTagsForServiceOffering",
      inputSchema: appliedTagsSchema,
      handler: (input) =>
        run(appliedTagsSchema, input, async (parsed): Promise<readonly Tag[]> =>
          client.appliedInventoriesTagsForServiceOffering(parsed.id, {
            service_parameters: parsed.serviceParameters,
          })
        ),
    },
    {
      name: "order_service_offering",
      description:
        "Order an existing ServiceOffering and return the created task id (POST /service_offerings/{id}/order).",
      method: "POST",
      path: "/service_offerings/{id}/order",
      operationId: "orderServiceOffering",
      inputSchema: orderSchema,
      handler: (input) =>
        run(orderSchema, input, async (parsed): Promise<{ readonly task_id?: string }> =>
          client.orderServiceOffering(parsed.id, {
            service_parameters: parsed.serviceParameters,
            provider_control_parameters: parsed.providerControlParameters,
            service_plan_id: parsed.servicePlanId,
          })
        ),
    },
    listTool(
      "list_service_offering_service_instances",
      "List ServiceInstances for a ServiceOffering (GET /service_offerings/{id}/service_instances).",
      "/service_offerings/{id}/service_instances",
      "listServiceOfferingServiceInstances",
      (id, params) => client.listServiceOfferingServiceInstances(id, params)
    ),
    listTool(
      "list_service_offering_service_offering_nodes",
      "List ServiceOfferingNodes for a ServiceOffering (GET /service_offerings/{id}/service_offering_nodes).",
      "/service_offerings/{id}/service_offering_nodes",
      "listServiceOfferingServiceOfferingNodes",
      (id, params) => client.listServiceOfferingServiceOfferingNodes(id, params)
    ),
    listTool(
      "list_service_offering_service_plans",
      "List ServicePlans for a ServiceOffering (GET /service_offerings/{id}/service_plans).",
      "/service_offerings/{id}/service_plans",
      "listServiceOfferingServicePlans",
      (id, params) => client.listServiceOfferingServicePlans(id, params)
    ),
    listTool(
      "list_service_plans",
      "List ServicePlans with pagination, filtering and sorting (GET /service_plans).",
      "/service_plans",
      "listServicePlans",
      (_id, params) => client.listServicePlans(params)
    ),
    showTool(
      "show_service_plan",
      "Show an existing ServicePlan by id (GET /service_plans/{id}).",
      "/service_plans/{id}",
      "showServicePlan",
      (id) => client.showServicePlan(id)
    ),
    listTool(
      "list_sources",
      "List Sources with pagination, filtering and sorting (GET /sources).",
      "/sources",
      "listSources",
      (_id, params) => client.listSources(params)
    ),
    showTool(
      "show_source",
      "Show an existing Source by id (GET /sources/{id}).",
      "/sources/{id}",
      "showSource",
      (id) => client.showSource(id)
    ),
    {
      name: "incremental_refresh_source",
      description: "Trigger an incremental refresh of a Source (PATCH /sources/{id}/incremental_refresh).",
      method: "PATCH",
      path: "/sources/{id}/incremental_refresh",
      operationId: "incrementalRefreshSource",
      inputSchema: showSchema,
      handler: (input) =>
        run(showSchema, input, async (parsed): Promise<void> => client.incrementalRefreshSource(parsed.id)),
    },
    {
      name: "refresh_source",
      description: "Trigger a full refresh of a Source (PATCH /sources/{id}/refresh).",
      method: "PATCH",
      path: "/sources/{id}/refresh",
      operationId: "refreshSource",
      inputSchema: showSchema,
      handler: (input) => run(showSchema, input, async (parsed): Promise<void> => client.refreshSource(parsed.id)),
    },
    listTool(
      "list_source_service_instances",
      "List ServiceInstances for a Source (GET /sources/{id}/service_instances).",
      "/sources/{id}/service_instances",
      "listSourceServiceInstances",
      (id, params) => client.listSourceServiceInstances(id, params)
    ),
    listTool(
      "list_source_service_inventories",
      "List ServiceInventories for a Source (GET /sources/{id}/service_inventories).",
      "/sources/{id}/service_inventories",
      "listSourceServiceInventories",
      (id, params) => client.listSourceServiceInventories(id, params)
    ),
    listTool(
      "list_source_service_offering_nodes",
      "List ServiceOfferingNodes for a Source (GET /sources/{id}/service_offering_nodes).",
      "/sources/{id}/service_offering_nodes",
      "listSourceServiceOfferingNodes",
      (id, params) => client.listSourceServiceOfferingNodes(id, params)
    ),
    listTool(
      "list_source_service_offerings",
      "List ServiceOfferings for a Source (GET /sources/{id}/service_offerings).",
      "/sources/{id}/service_offerings",
      "listSourceServiceOfferings",
      (id, params) => client.listSourceServiceOfferings(id, params)
    ),
    listTool(
      "list_source_service_plans",
      "List ServicePlans for a Source (GET /sources/{id}/service_plans).",
      "/sources/{id}/service_plans",
      "listSourceServicePlans",
      (id, params) => client.listSourceServicePlans(id, params)
    ),
    listTool(
      "list_source_tasks",
      "List Tasks for a Source (GET /sources/{id}/tasks).",
      "/sources/{id}/tasks",
      "listSourceTasks",
      (id, params) => client.listSourceTasks(id, params)
    ),
    listTool(
      "list_tags",
      "List Tags with pagination, filtering and sorting (GET /tags).",
      "/tags",
      "listTags",
      (_id, params) => client.listTags(params)
    ),
    listTool(
      "list_tasks",
      "List Tasks with pagination, filtering and sorting (GET /tasks).",
      "/tasks",
      "listTasks",
      (_id, params) => client.listTasks(params)
    ),
    {
      name: "show_task",
      description: "Show an existing Task by UUID (GET /tasks/{id}).",
      method: "GET",
      path: "/tasks/{id}",
      operationId: "showTask",
      inputSchema: taskIdSchema,
      handler: (input) =>
        run(taskIdSchema, input, async (parsed): Promise<Task> => client.showTask(parsed.id)),
    },
    {
      name: "update_task",
      description: "Update the state, status or output of an existing Task (PATCH /tasks/{id}).",
      method: "PATCH",
      path: "/tasks/{id}",
      operationId: "updateTask",
      inputSchema: taskUpdateSchema,
      handler: (input) =>
        run(taskUpdateSchema, input, async (parsed): Promise<void> =>
          client.updateTask(parsed.id, {
            name: parsed.name,
            message: parsed.message,
            state: parsed.state,
            status: parsed.status,
            type: parsed.type,
            output: parsed.output,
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { Collection, JsonObject, Tag, Task };
