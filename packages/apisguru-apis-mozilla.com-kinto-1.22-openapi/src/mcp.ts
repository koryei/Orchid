import { z } from "zod";
import { ApiError, OrchidClient, type BatchPayload, type ListParams } from "./client";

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

/** Semantic MCP server exposing every operation of the Remote Settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mozilla.com-kinto-1.22-openapi";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const listFields = {
  _limit: z.number().int().min(0).optional().describe("Maximum number of items to return"),
  _sort: z
    .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
    .optional()
    .describe("Sort order, e.g. -last_modified"),
  _token: z.string().optional().describe("Continuation token from a previous response"),
  _since: z.number().int().min(0).optional().describe("Only objects modified since this timestamp"),
  _to: z.number().int().min(0).optional().describe("Only objects modified up to this timestamp"),
  _before: z.number().int().min(0).optional().describe("Only objects modified before this timestamp"),
  _fields: z
    .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
    .optional()
    .describe("Restrict the returned fields"),
  id: z.string().min(1).optional().describe("Filter by object id"),
  last_modified: z.number().int().min(0).optional().describe("Filter by exact last_modified value"),
  ifMatch: z.string().min(1).optional().describe("If-Match header value for conditional reads"),
  ifNoneMatch: z.string().min(1).optional().describe("If-None-Match header value for conditional reads"),
};

const listSchema = z.object(listFields).strict();

const bucketIdField = z.string().min(1).describe("Bucket id");
const collectionIdField = z.string().min(1).describe("Collection id");
const recordIdField = z.string().min(1).describe("Record id");
const collectionKeyField = z.string().min(1).describe("Collection id");
const groupKeyField = z.string().min(1).describe("Group id");
const bucketKeyField = z.string().min(1).describe("Bucket id");

const bucketSchema = z.object({ ...listFields, bucket_id: bucketIdField }).strict();
const collectionSchema = z.object({ ...listFields, bucket_id: bucketIdField, id: collectionKeyField }).strict();
const recordsSchema = z.object({ ...listFields, bucket_id: bucketIdField, collection_id: collectionIdField }).strict();
const recordSchema = z
  .object({
    _fields: listFields._fields,
    ifMatch: listFields.ifMatch,
    ifNoneMatch: listFields.ifNoneMatch,
    bucket_id: bucketIdField,
    collection_id: collectionIdField,
    id: recordIdField,
  })
  .strict();
const groupSchema = z.object({ ...listFields, bucket_id: bucketIdField }).strict();
const singleGroupSchema = z.object({ ...listFields, bucket_id: bucketIdField, id: groupKeyField }).strict();
const singleBucketSchema = z.object({ ...listFields, id: bucketKeyField }).strict();

const changesetSchema = z
  .object({
    bid: bucketIdField,
    cid: collectionIdField,
    _expected: z.string().min(1).describe("Expected collection timestamp"),
    _since: z.string().optional().describe("Timestamp to diff from"),
    _limit: z.number().int().optional().describe("Maximum number of changes"),
    bucket: z.string().optional().describe("Bucket override"),
    collection: z.string().optional().describe("Collection override"),
  })
  .strict();

const batchEntrySchema = z
  .object({
    path: z.string().regex(/^\//).describe("Request path, must start with /"),
    method: z.enum(["GET", "HEAD", "DELETE", "TRACE", "POST", "PUT", "PATCH"]).optional().describe("HTTP method"),
    headers: z.record(z.unknown()).optional().describe("Request headers"),
    body: z.record(z.unknown()).optional().describe("Request body"),
  })
  .strict();

const batchDefaultsSchema = z
  .object({
    path: z.string().regex(/^\//).optional().describe("Default request path"),
    method: z.enum(["GET", "HEAD", "DELETE", "TRACE", "POST", "PUT", "PATCH"]).optional().describe("Default HTTP method"),
    headers: z.record(z.unknown()).optional().describe("Default request headers"),
    body: z.record(z.unknown()).optional().describe("Default request body"),
  })
  .strict();

const batchSchema = z
  .object({
    requests: z.array(batchEntrySchema).min(1).describe("Operations to execute"),
    defaults: batchDefaultsSchema.optional().describe("Defaults applied to every request"),
  })
  .strict();

const attachmentSchema = z
  .object({
    bucket_id: bucketIdField,
    collection_id: collectionIdField,
    id: recordIdField,
    body: z.record(z.unknown()).optional().describe("Attachment metadata"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data === undefined ? null : data);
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

type ListInput = z.infer<typeof listSchema>;

function toListParams(parsed: ListInput): ListParams {
  return {
    _limit: parsed._limit,
    _sort: parsed._sort,
    _token: parsed._token,
    _since: parsed._since,
    _to: parsed._to,
    _before: parsed._before,
    _fields: parsed._fields,
    id: parsed.id,
    last_modified: parsed.last_modified,
    ifMatch: parsed.ifMatch,
    ifNoneMatch: parsed.ifNoneMatch,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "server_info",
      description: "Return information about the running Remote Settings instance (GET /).",
      method: "GET",
      path: "/",
      operationId: "server_info",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.serverInfo()),
    },
    {
      name: "get_openapi_spec",
      description: "Return the OpenAPI description of the running instance (GET /__api__).",
      method: "GET",
      path: "/__api__",
      operationId: "get_openapi_spec",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getOpenapiSpec()),
    },
    {
      name: "heartbeat",
      description: "Check that the server and its subsystems are working (GET /__heartbeat__).",
      method: "GET",
      path: "/__heartbeat__",
      operationId: "__heartbeat__",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.heartbeat()),
    },
    {
      name: "lbheartbeat",
      description: "Load-balancer reachability probe (GET /__lbheartbeat__).",
      method: "GET",
      path: "/__lbheartbeat__",
      operationId: "__lbheartbeat__",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.lbHeartbeat()),
    },
    {
      name: "get_version",
      description: "Return the running instance version information (GET /__version__).",
      method: "GET",
      path: "/__version__",
      operationId: "__version__",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.getVersion()),
    },
    {
      name: "batch",
      description: "Execute a list of operations in a single HTTP request (POST /batch).",
      method: "POST",
      path: "/batch",
      operationId: "batch",
      inputSchema: batchSchema,
      handler: (input) =>
        run(batchSchema, input, (parsed) => {
          const payload: BatchPayload = { requests: parsed.requests };
          if (parsed.defaults !== undefined) {
            return client.batch({ ...payload, defaults: parsed.defaults });
          }
          return client.batch(payload);
        }),
    },
    {
      name: "get_buckets",
      description: "List the buckets visible to the caller, with filtering and pagination (GET /buckets).",
      method: "GET",
      path: "/buckets",
      operationId: "get_buckets",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (parsed) => client.getBuckets(toListParams(parsed))),
    },
    {
      name: "get_changess",
      description: "List the change records of the monitor collection (GET /buckets/monitor/collections/changes/records).",
      method: "GET",
      path: "/buckets/monitor/collections/changes/records",
      operationId: "get_changess",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (parsed) => client.getChangess(toListParams(parsed))),
    },
    {
      name: "get_collection_changeset",
      description:
        "Return the changeset of a collection since a timestamp (GET /buckets/{bid}/collections/{cid}/changeset).",
      method: "GET",
      path: "/buckets/{bid}/collections/{cid}/changeset",
      operationId: "get_collection-changeset",
      inputSchema: changesetSchema,
      handler: (input) =>
        run(changesetSchema, input, (parsed) =>
          client.getCollectionChangeset(parsed.bid, parsed.cid, {
            _expected: parsed._expected,
            _since: parsed._since,
            _limit: parsed._limit,
            bucket: parsed.bucket,
            collection: parsed.collection,
          })
        ),
    },
    {
      name: "get_collections",
      description: "List the collections of a bucket (GET /buckets/{bucket_id}/collections).",
      method: "GET",
      path: "/buckets/{bucket_id}/collections",
      operationId: "get_collections",
      inputSchema: bucketSchema,
      handler: (input) =>
        run(bucketSchema, input, (parsed) => client.getCollections(parsed.bucket_id, toListParams(parsed))),
    },
    {
      name: "get_records",
      description: "List the records of a collection (GET /buckets/{bucket_id}/collections/{collection_id}/records).",
      method: "GET",
      path: "/buckets/{bucket_id}/collections/{collection_id}/records",
      operationId: "get_records",
      inputSchema: recordsSchema,
      handler: (input) =>
        run(recordsSchema, input, (parsed) =>
          client.getRecords(parsed.bucket_id, parsed.collection_id, toListParams(parsed))
        ),
    },
    {
      name: "get_record",
      description: "Fetch a single record (GET /buckets/{bucket_id}/collections/{collection_id}/records/{id}).",
      method: "GET",
      path: "/buckets/{bucket_id}/collections/{collection_id}/records/{id}",
      operationId: "get_record",
      inputSchema: recordSchema,
      handler: (input) =>
        run(recordSchema, input, (parsed) =>
          client.getRecord(parsed.bucket_id, parsed.collection_id, parsed.id, {
            _fields: parsed._fields,
            ifMatch: parsed.ifMatch,
            ifNoneMatch: parsed.ifNoneMatch,
          })
        ),
    },
    {
      name: "delete_attachment",
      description:
        "Delete the attachment of a record (DELETE /buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment).",
      method: "DELETE",
      path: "/buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment",
      operationId: "delete_attachment",
      inputSchema: attachmentSchema,
      handler: (input) =>
        run(attachmentSchema, input, (parsed) =>
          client.deleteAttachment(parsed.bucket_id, parsed.collection_id, parsed.id)
        ),
    },
    {
      name: "create_attachment",
      description:
        "Upload the attachment of a record (POST /buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment).",
      method: "POST",
      path: "/buckets/{bucket_id}/collections/{collection_id}/records/{id}/attachment",
      operationId: "create_attachment",
      inputSchema: attachmentSchema,
      handler: (input) =>
        run(attachmentSchema, input, (parsed) =>
          client.createAttachment(parsed.bucket_id, parsed.collection_id, parsed.id, parsed.body ?? {})
        ),
    },
    {
      name: "get_collection",
      description: "Fetch a single collection (GET /buckets/{bucket_id}/collections/{id}).",
      method: "GET",
      path: "/buckets/{bucket_id}/collections/{id}",
      operationId: "get_collection",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, (parsed) =>
          client.getCollection(parsed.bucket_id, parsed.id, toListParams(parsed))
        ),
    },
    {
      name: "get_groups",
      description: "List the groups of a bucket (GET /buckets/{bucket_id}/groups).",
      method: "GET",
      path: "/buckets/{bucket_id}/groups",
      operationId: "get_groups",
      inputSchema: groupSchema,
      handler: (input) => run(groupSchema, input, (parsed) => client.getGroups(parsed.bucket_id, toListParams(parsed))),
    },
    {
      name: "get_group",
      description: "Fetch a single group (GET /buckets/{bucket_id}/groups/{id}).",
      method: "GET",
      path: "/buckets/{bucket_id}/groups/{id}",
      operationId: "get_group",
      inputSchema: singleGroupSchema,
      handler: (input) =>
        run(singleGroupSchema, input, (parsed) => client.getGroup(parsed.bucket_id, parsed.id, toListParams(parsed))),
    },
    {
      name: "get_bucket",
      description: "Fetch a single bucket (GET /buckets/{id}).",
      method: "GET",
      path: "/buckets/{id}",
      operationId: "get_bucket",
      inputSchema: singleBucketSchema,
      handler: (input) =>
        run(singleBucketSchema, input, (parsed) => client.getBucket(parsed.id, toListParams(parsed))),
    },
    {
      name: "contribute",
      description: "Return open source contributing information (GET /contribute.json).",
      method: "GET",
      path: "/contribute.json",
      operationId: "contribute",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.contribute()),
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
