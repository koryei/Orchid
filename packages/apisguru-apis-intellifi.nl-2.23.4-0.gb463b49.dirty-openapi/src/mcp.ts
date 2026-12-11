import { z } from "zod";
import {
  ApiError,
  BrainClient,
  type ClientOptions,
  type FilterParams,
  type JsonValue,
} from "./client";
import {
  assertSafeJson,
  hasDangerousKey,
  hasUnsafePathValue,
  isSafeJson,
  sanitizeHeaderValue,
} from "./security";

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

/** Semantic MCP server exposing every operation of the Brain Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-intellifi.nl-2.23.4-0.gb463b49.dirty-openapi";
const SERVER_VERSION = "2.23.4";

/** Maximum identifier length accepted by the MCP schemas. */
const MAX_ID_LENGTH = 512;

/** Maximum query filter entries accepted by the MCP schemas. */
const MAX_FILTER_KEYS = 64;

/** Recursive Zod schema for any JSON value accepted as a request body. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue),
  ])
);

/** Bounded, prototype-pollution-safe JSON request body schema. */
const safeJsonValue: z.ZodType<JsonValue> = jsonValue.refine(
  (value) => isSafeJson(value),
  "Unsafe JSON body: prototype pollution key, oversized payload or excessive nesting"
);

/** Identifier that cannot escape its path segment. */
const idSchema = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .refine((value) => !hasUnsafePathValue(value), "Unsafe identifier: path traversal rejected")
  .describe("Unique identifier of the resource, e.g. 5b8d0b717503c445552a1865");

/** Filename that cannot escape its path segment. */
const filenameSchema = z
  .string()
  .min(1)
  .max(MAX_ID_LENGTH)
  .refine((value) => !hasUnsafePathValue(value), "Unsafe filename: path traversal rejected")
  .describe("Filename of the stored blob, e.g. photo.jpg");

/** Query filter record without prototype-polluting keys. */
const filterSchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .refine((value) => !hasDangerousKey(value), "Prototype pollution key rejected in filter")
  .refine(
    (value) => Object.keys(value).length <= MAX_FILTER_KEYS,
    `Filter accepts at most ${MAX_FILTER_KEYS} keys`
  )
  .describe("Resource specific query filters, e.g. { label: '*foo*', is_present: true }");

const listShape = {
  after: z.string().optional().describe("Limits on time_created, exclusive start of the range"),
  after_id: z.string().optional().describe("Limits on id, exclusive start of the range"),
  before: z.string().optional().describe("Limits on time_created, exclusive end of the range"),
  before_id: z.string().optional().describe("Limits on id, exclusive end of the range"),
  from: z.string().optional().describe("Limits on time_created, inclusive start of the range"),
  from_id: z.string().optional().describe("Limits on id, inclusive start of the range"),
  until: z.string().optional().describe("Limits on time_created, inclusive end of the range"),
  until_id: z.string().optional().describe("Limits on id, inclusive end of the range"),
  id_only: z.boolean().optional().describe("Show _id instead of _url in references"),
  limit: z.number().int().min(1).optional().describe("Maximum number of returned resources"),
  populate: z.string().optional().describe("Expand references, comma separated field names"),
  results_only: z.boolean().optional().describe("Return a bare JSON array without the envelope"),
  select: z.string().optional().describe("Select which properties should be returned"),
  sort: z.string().optional().describe("Sort fields, prefix a field with - for reverse order"),
  timeout_s: z.number().min(0).optional().describe("Query timeout override in seconds"),
  id: z.string().optional().describe("Filter on the unique identifier"),
  time_created: z.string().optional().describe("Filter on the creation timestamp"),
  time_updated: z.string().optional().describe("Filter on the update timestamp"),
  filter: filterSchema.optional(),
};

const listSchema = z.object(listShape).strict();
const noneSchema = z.object({}).strict();
const getSchema = z.object({ id: idSchema }).strict();
const createSchema = z.object({ body: safeJsonValue }).strict();
const createForIdSchema = z.object({ id: idSchema, body: safeJsonValue }).strict();
const updateSchema = z.object({ id: idSchema, body: safeJsonValue }).strict();
const updateForIdSchema = z
  .object({ id: idSchema, setId: idSchema, body: safeJsonValue })
  .strict();
const twoIdsSchema = z.object({ id: idSchema, setId: idSchema }).strict();
const listForIdSchema = z
  .object({
    id: idSchema,
    limit: listShape.limit,
    filter: filterSchema.optional(),
  })
  .strict();
const addIdsSchema = z
  .object({
    id: idSchema,
    itemIds: z
      .array(z.string().min(1).max(MAX_ID_LENGTH))
      .min(1)
      .max(1_000)
      .describe("Identifiers added to the list"),
  })
  .strict();
const addBodyForIdSchema = z.object({ id: idSchema, body: safeJsonValue }).strict();
const removeIdSchema = z.object({ id: idSchema, itemId: idSchema }).strict();
const downloadSchema = z.object({ id: idSchema, filename: filenameSchema }).strict();
const uploadSchema = z
  .object({
    id: idSchema,
    file: z.string().min(1).describe("Raw content uploaded as the blob body"),
    filename: z
      .string()
      .min(1)
      .max(MAX_ID_LENGTH)
      .refine((value) => !hasUnsafePathValue(value), "Unsafe filename: path traversal rejected")
      .optional()
      .describe("Filename reported in the multipart part"),
    contentType: z
      .string()
      .min(1)
      .max(255)
      .refine((value) => !/[\r\n]/.test(value), "Invalid CRLF sequence in content type")
      .optional()
      .describe("Media type of the uploaded content"),
  })
  .strict();

type OperationKind =
  | "none"
  | "list"
  | "listForId"
  | "get"
  | "twoIds"
  | "create"
  | "createForId"
  | "update"
  | "updateForId"
  | "delete"
  | "addIds"
  | "removeId"
  | "download"
  | "upload";

interface OperationDescriptor {
  readonly name: string;
  readonly summary: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly kind: OperationKind;
}

const OPERATIONS: readonly OperationDescriptor[] = [
  { name: "get_authinfo", summary: "Authentication information for the current session", method: "GET", path: "/authinfo", operationId: "getAuthinfo", kind: "none" },
  { name: "get_blobs", summary: "Get all binary large objects (blobs)", method: "GET", path: "/blobs", operationId: "getBlobs", kind: "list" },
  { name: "add_blob", summary: "Create binary large object (blob) metadata", method: "POST", path: "/blobs", operationId: "addBlob", kind: "create" },
  { name: "delete_blob", summary: "Delete a binary large object (blob)", method: "DELETE", path: "/blobs/{id}", operationId: "deleteBlob", kind: "delete" },
  { name: "get_blob_metadata", summary: "Get binary large object (blob) metadata", method: "GET", path: "/blobs/{id}", operationId: "getBlobMetadataById", kind: "get" },
  { name: "download_blob", summary: "Download the stored content of a blob", method: "GET", path: "/blobs/{id}/download/{filename}", operationId: "getBlobById", kind: "download" },
  { name: "upload_blob", summary: "Create or replace the content of a blob", method: "POST", path: "/blobs/{id}/upload", operationId: "uploadBlobById", kind: "upload" },
  { name: "get_events", summary: "Get all events", method: "GET", path: "/events", operationId: "getEvents", kind: "list" },
  { name: "get_event", summary: "Get a single event", method: "GET", path: "/events/{id}", operationId: "getEventById", kind: "get" },
  { name: "get_items", summary: "Get all tracked items", method: "GET", path: "/items", operationId: "getItems", kind: "list" },
  { name: "add_item", summary: "Create an item", method: "POST", path: "/items", operationId: "addItem", kind: "create" },
  { name: "delete_item", summary: "Delete an item", method: "DELETE", path: "/items/{id}", operationId: "deleteItem", kind: "delete" },
  { name: "get_item", summary: "Get a single item", method: "GET", path: "/items/{id}", operationId: "getItemById", kind: "get" },
  { name: "update_item", summary: "Update an existing item", method: "PUT", path: "/items/{id}", operationId: "updateItem", kind: "update" },
  { name: "get_keys", summary: "Get all API keys (administrative session only)", method: "GET", path: "/keys", operationId: "getKeys", kind: "list" },
  { name: "add_key", summary: "Create an API key (administrative session only)", method: "POST", path: "/keys", operationId: "addKey", kind: "create" },
  { name: "delete_key", summary: "Delete an API key", method: "DELETE", path: "/keys/{id}", operationId: "deleteKey", kind: "delete" },
  { name: "get_key", summary: "Get a single API key", method: "GET", path: "/keys/{id}", operationId: "getKeyById", kind: "get" },
  { name: "update_key", summary: "Update an existing API key", method: "PUT", path: "/keys/{id}", operationId: "updateKey", kind: "update" },
  { name: "get_kv_pairs", summary: "Get all key-value pairs", method: "GET", path: "/kvpairs", operationId: "getKvPairs", kind: "list" },
  { name: "add_kv_pair", summary: "Create a key-value pair", method: "POST", path: "/kvpairs", operationId: "addKvPairs", kind: "create" },
  { name: "delete_kv_pair", summary: "Delete a key-value pair", method: "DELETE", path: "/kvpairs/{id}", operationId: "deleteKvPair", kind: "delete" },
  { name: "get_kv_pair", summary: "Get a single key-value pair", method: "GET", path: "/kvpairs/{id}", operationId: "getKvPairsById", kind: "get" },
  { name: "update_kv_pair", summary: "Update an existing key-value pair", method: "PUT", path: "/kvpairs/{id}", operationId: "updateKvPair", kind: "update" },
  { name: "get_location_rules", summary: "Get all location rules", method: "GET", path: "/locationrules", operationId: "getLocationRules", kind: "list" },
  { name: "add_location_rule", summary: "Create a location rule", method: "POST", path: "/locationrules", operationId: "addLocationRule", kind: "create" },
  { name: "delete_location_rule", summary: "Delete a location rule", method: "DELETE", path: "/locationrules/{id}", operationId: "deleteLocationRule", kind: "delete" },
  { name: "get_location_rule", summary: "Get a single location rule", method: "GET", path: "/locationrules/{id}", operationId: "getLocationRuleById", kind: "get" },
  { name: "update_location_rule", summary: "Update an existing location rule", method: "PUT", path: "/locationrules/{id}", operationId: "updateLocationRule", kind: "update" },
  { name: "get_locations", summary: "Get all locations", method: "GET", path: "/locations", operationId: "getLocations", kind: "list" },
  { name: "add_location", summary: "Create a location", method: "POST", path: "/locations", operationId: "addLocation", kind: "create" },
  { name: "delete_location", summary: "Delete a location", method: "DELETE", path: "/locations/{id}", operationId: "deleteLocation", kind: "delete" },
  { name: "get_location", summary: "Get a single location", method: "GET", path: "/locations/{id}", operationId: "getLocationById", kind: "get" },
  { name: "update_location", summary: "Update an existing location", method: "PUT", path: "/locations/{id}", operationId: "updateLocation", kind: "update" },
  { name: "get_presences", summary: "Get all presences", method: "GET", path: "/presences", operationId: "getPresences", kind: "list" },
  { name: "get_presence", summary: "Get a single presence", method: "GET", path: "/presences/{id}", operationId: "getPresenceById", kind: "get" },
  { name: "get_services", summary: "Get all services", method: "GET", path: "/services", operationId: "getServices", kind: "list" },
  { name: "get_service", summary: "Get a single service", method: "GET", path: "/services/{id}", operationId: "getServiceById", kind: "get" },
  { name: "update_service", summary: "Update an existing service", method: "PUT", path: "/services/{id}", operationId: "updateService", kind: "update" },
  { name: "get_item_lists", summary: "Get all item lists", method: "GET", path: "/sets/itemlists", operationId: "getItemLists", kind: "list" },
  { name: "add_item_list", summary: "Create an item list", method: "POST", path: "/sets/itemlists", operationId: "addItemList", kind: "create" },
  { name: "delete_item_list", summary: "Delete an item list", method: "DELETE", path: "/sets/itemlists/{id}", operationId: "deleteItemSet", kind: "delete" },
  { name: "get_item_list", summary: "Get a single item list", method: "GET", path: "/sets/itemlists/{id}", operationId: "getItemListById", kind: "get" },
  { name: "update_item_list", summary: "Update an existing item list", method: "PUT", path: "/sets/itemlists/{id}", operationId: "updateItemList", kind: "update" },
  { name: "get_item_list_ids", summary: "Get item ids of an item list", method: "GET", path: "/sets/itemlists/{id}/ids", operationId: "getItemListIdsById", kind: "get" },
  { name: "add_item_list_ids", summary: "Add items to an existing item list", method: "POST", path: "/sets/itemlists/{id}/ids", operationId: "addItemIdsList", kind: "addIds" },
  { name: "remove_item_from_item_list", summary: "Delete an item from an item list", method: "DELETE", path: "/sets/itemlists/{id}/ids/{itemId}", operationId: "deleteItemIdFromItemList", kind: "removeId" },
  { name: "get_spot_lists", summary: "Get all spot lists", method: "GET", path: "/sets/spotlists", operationId: "getSpotLists", kind: "list" },
  { name: "add_spot_list", summary: "Create a spot list", method: "POST", path: "/sets/spotlists", operationId: "addSpotList", kind: "create" },
  { name: "delete_spot_list", summary: "Delete a spot list", method: "DELETE", path: "/sets/spotlists/{id}", operationId: "deleteSpotList", kind: "delete" },
  { name: "get_spot_list", summary: "Get a single spot list", method: "GET", path: "/sets/spotlists/{id}", operationId: "getSpotListById", kind: "get" },
  { name: "update_spot_list", summary: "Update an existing spot list", method: "PUT", path: "/sets/spotlists/{id}", operationId: "updateSpotList", kind: "update" },
  { name: "get_spot_list_ids", summary: "Get spot ids of a spot list", method: "GET", path: "/sets/spotlists/{id}/ids", operationId: "getSpotListIdsById", kind: "get" },
  { name: "add_spot_list_ids", summary: "Add spots to an existing spot list", method: "POST", path: "/sets/spotlists/{id}/ids", operationId: "addItemIdsSpotList", kind: "addIds" },
  { name: "remove_spot_from_spot_list", summary: "Delete a spot from a spot list", method: "DELETE", path: "/sets/spotlists/{id}/ids/{itemId}", operationId: "deleteItemIdFromSpotList", kind: "removeId" },
  { name: "get_spots", summary: "Get all spots", method: "GET", path: "/spots", operationId: "getSpots", kind: "list" },
  { name: "get_spot", summary: "Get a single spot", method: "GET", path: "/spots/{id}", operationId: "getSpotById", kind: "get" },
  { name: "update_spot", summary: "Update an existing spot", method: "PUT", path: "/spots/{id}", operationId: "updateSpot", kind: "update" },
  { name: "get_spot_sets", summary: "Get the spot sets of a spot", method: "GET", path: "/spots/{id}/sets", operationId: "getSpotSetsById", kind: "get" },
  { name: "add_spot_set", summary: "Create a spot set on a spot", method: "POST", path: "/spots/{id}/sets", operationId: "addSpotSet", kind: "createForId" },
  { name: "get_spot_set", summary: "Get a single spot set", method: "GET", path: "/spots/{id}/sets/{setId}", operationId: "getSpotSetById", kind: "twoIds" },
  { name: "update_spot_set", summary: "Update an existing spot set", method: "PUT", path: "/spots/{id}/sets/{setId}", operationId: "updateSpotSet", kind: "updateForId" },
  { name: "get_spotsets", summary: "Get all spot sets", method: "GET", path: "/spotsets", operationId: "getSpotsets", kind: "none" },
  { name: "add_spotset", summary: "Create a spot set", method: "POST", path: "/spotsets", operationId: "addSpotset", kind: "create" },
  { name: "get_spotset", summary: "Get a single spot set by id", method: "GET", path: "/spotsets/{id}", operationId: "getSpotsetById", kind: "get" },
  { name: "update_spotset", summary: "Update an existing spot set by id", method: "PUT", path: "/spotsets/{id}", operationId: "updateSpotset", kind: "update" },
  { name: "get_subscriptions", summary: "Get all event subscriptions", method: "GET", path: "/subscriptions", operationId: "getSubscriptions", kind: "list" },
  { name: "add_subscription", summary: "Create an event subscription", method: "POST", path: "/subscriptions", operationId: "addSubscription", kind: "create" },
  { name: "delete_subscription", summary: "Delete an event subscription", method: "DELETE", path: "/subscriptions/{id}", operationId: "deleteSubscription", kind: "delete" },
  { name: "get_subscription", summary: "Get a single event subscription", method: "GET", path: "/subscriptions/{id}", operationId: "getSubscriptionById", kind: "get" },
  { name: "update_subscription", summary: "Update an existing event subscription", method: "PUT", path: "/subscriptions/{id}", operationId: "updateSubscription", kind: "update" },
  { name: "get_subscription_events", summary: "Get the events captured by a subscription", method: "GET", path: "/subscriptions/{id}/events", operationId: "getEventsForSubscriptionById", kind: "listForId" },
  { name: "get_users", summary: "Get all user accounts (administrative session only)", method: "GET", path: "/users", operationId: "getUsers", kind: "list" },
  { name: "add_user", summary: "Create a user account (administrative session only)", method: "POST", path: "/users", operationId: "addUser", kind: "create" },
  { name: "delete_user", summary: "Delete a user account", method: "DELETE", path: "/users/{id}", operationId: "deleteUser", kind: "delete" },
  { name: "get_user", summary: "Get a single user account", method: "GET", path: "/users/{id}", operationId: "getUserById", kind: "get" },
  { name: "update_user", summary: "Update an existing user account", method: "PUT", path: "/users/{id}", operationId: "updateUser", kind: "update" },
];

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data === undefined) {
    text = "null";
  } else {
    text = JSON.stringify(data);
  }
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
  try {
    assertSafeJson(input, "MCP input");
  } catch (error) {
    return errorResult(error);
  }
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

function schemaFor(kind: OperationKind): z.ZodTypeAny {
  switch (kind) {
    case "none":
      return noneSchema;
    case "list":
      return listSchema;
    case "listForId":
      return listForIdSchema;
    case "get":
    case "delete":
      return getSchema;
    case "twoIds":
      return twoIdsSchema;
    case "create":
      return createSchema;
    case "createForId":
    case "addIds":
      return addIdsSchema;
    case "update":
      return updateSchema;
    case "updateForId":
      return updateForIdSchema;
    case "removeId":
      return removeIdSchema;
    case "download":
      return downloadSchema;
    case "upload":
      return uploadSchema;
  }
}

function handlerFor(
  descriptor: OperationDescriptor,
  client: BrainClient
): (input: unknown) => Promise<McpToolResult> {
  const { method, path, kind } = descriptor;
  switch (kind) {
    case "none":
      return (input) => run(noneSchema, input, async () => client.call(method, path));
    case "list":
      return (input) =>
        run(listSchema, input, async (parsed) => {
          const { filter, ...query } = parsed;
          const merged: FilterParams = { ...query, ...(filter ?? {}) };
          return client.call(method, path, { query: merged });
        });
    case "listForId":
      return (input) =>
        run(listForIdSchema, input, async (parsed) => {
          const query: FilterParams = { limit: parsed.limit, ...(parsed.filter ?? {}) };
          return client.call(method, path, { path: { id: parsed.id }, query });
        });
    case "get":
    case "delete":
      return (input) =>
        run(getSchema, input, async (parsed) =>
          client.call(method, path, { path: { id: parsed.id } })
        );
    case "twoIds":
      return (input) =>
        run(twoIdsSchema, input, async (parsed) =>
          client.call(method, path, { path: { id: parsed.id, setId: parsed.setId } })
        );
    case "create":
      return (input) =>
        run(createSchema, input, async (parsed) => client.call(method, path, { body: parsed.body }));
    case "createForId":
      return (input) =>
        run(addBodyForIdSchema, input, async (parsed) =>
          client.call(method, path, { path: { id: parsed.id }, body: parsed.body })
        );
    case "update":
      return (input) =>
        run(updateSchema, input, async (parsed) =>
          client.call(method, path, { path: { id: parsed.id }, body: parsed.body })
        );
    case "updateForId":
      return (input) =>
        run(updateForIdSchema, input, async (parsed) =>
          client.call(method, path, {
            path: { id: parsed.id, setId: parsed.setId },
            body: parsed.body,
          })
        );
    case "addIds":
      return (input) =>
        run(addIdsSchema, input, async (parsed) =>
          client.call(method, path, { path: { id: parsed.id }, body: parsed.itemIds })
        );
    case "removeId":
      return (input) =>
        run(removeIdSchema, input, async (parsed) =>
          client.call(method, path, { path: { id: parsed.id, itemId: parsed.itemId } })
        );
    case "download":
      return (input) =>
        run(downloadSchema, input, async (parsed) =>
          client.call(method, path, { path: { id: parsed.id, filename: parsed.filename } })
        );
    case "upload":
      return (input) =>
        run(uploadSchema, input, async (parsed) => {
          const form = new FormData();
          const blob = new Blob([parsed.file], {
            type: sanitizeHeaderValue(parsed.contentType ?? "application/octet-stream"),
          });
          form.set("file", blob, parsed.filename ?? "blob");
          return client.uploadBlobById(parsed.id, form);
        });
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BrainClient): readonly McpTool[] {
  return OPERATIONS.map((descriptor) => ({
    name: descriptor.name,
    description: `${descriptor.summary} (${descriptor.method} ${descriptor.path}).`,
    method: descriptor.method,
    path: descriptor.path,
    operationId: descriptor.operationId,
    inputSchema: schemaFor(descriptor.kind),
    handler: handlerFor(descriptor, client),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BrainClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BrainClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BrainClient());

export type { ClientOptions };
