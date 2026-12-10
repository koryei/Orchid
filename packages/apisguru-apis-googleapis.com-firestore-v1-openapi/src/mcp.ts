/**
 * Semantic MCP server for the Cloud Firestore API (v1).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { ApiError, FirestoreClient, type JsonValue, type QueryMap } from "./client";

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

/** A semantic MCP tool bound to exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Firestore API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firestore-v1-openapi";
const SERVER_VERSION = "1.0.0";

/** Recursive JSON value accepted where the OpenAPI document is itself recursive. */
const jsonValueSchema: z.ZodTypeAny = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValueSchema),
    z.record(z.string(), jsonValueSchema),
  ])
);

/** Arbitrary JSON object (used for deeply recursive Firestore query trees). */
const jsonObjectSchema = z.record(z.string(), jsonValueSchema);

const latLngSchema = z
  .object({ latitude: z.number().optional(), longitude: z.number().optional() })
  .strict();

/** Firestore `Value`, recursive through array/map values. */
const valueSchema: z.ZodTypeAny = z.lazy(() =>
  z
    .object({
      nullValue: z.enum(["NULL_VALUE"]).optional(),
      booleanValue: z.boolean().optional(),
      integerValue: z.string().optional(),
      doubleValue: z.number().optional(),
      timestampValue: z.string().optional(),
      stringValue: z.string().optional(),
      bytesValue: z.string().optional(),
      referenceValue: z.string().optional(),
      geoPointValue: latLngSchema.optional(),
      arrayValue: z.object({ values: z.array(valueSchema).optional() }).strict().optional(),
      mapValue: z
        .object({ fields: z.record(z.string(), valueSchema).optional() })
        .strict()
        .optional(),
    })
    .strict()
);

const documentMaskSchema = z.object({ fieldPaths: z.array(z.string()).optional() }).strict();

const preconditionSchema = z
  .object({ exists: z.boolean().optional(), updateTime: z.string().optional() })
  .strict();

const transactionOptionsSchema = z
  .object({
    readOnly: z.object({ readTime: z.string().optional() }).strict().optional(),
    readWrite: z.object({ retryTransaction: z.string().optional() }).strict().optional(),
  })
  .strict();

/** A Firestore document resource. */
const documentSchema = z
  .object({
    name: z.string().optional(),
    fields: z.record(z.string(), valueSchema).optional(),
    createTime: z.string().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const fieldTransformSchema: z.ZodTypeAny = z.lazy(() =>
  z
    .object({
      fieldPath: z.string().optional(),
      setToServerValue: z.enum(["SERVER_VALUE_UNSPECIFIED", "REQUEST_TIME"]).optional(),
      increment: valueSchema.optional(),
      maximum: valueSchema.optional(),
      minimum: valueSchema.optional(),
      appendMissingElements: z.object({ values: z.array(valueSchema).optional() }).strict().optional(),
      removeAllFromArray: z.object({ values: z.array(valueSchema).optional() }).strict().optional(),
    })
    .strict()
);

const documentTransformSchema = z
  .object({
    document: z.string().optional(),
    fieldTransforms: z.array(fieldTransformSchema).optional(),
  })
  .strict();

const writeSchema = z
  .object({
    update: documentSchema.optional(),
    delete: z.string().optional(),
    updateMask: documentMaskSchema.optional(),
    currentDocument: preconditionSchema.optional(),
    transform: documentTransformSchema.optional(),
    updateTransforms: z.array(fieldTransformSchema).optional(),
  })
  .strict();

const fieldReferenceSchema = z.object({ fieldPath: z.string().optional() }).strict();

const cursorSchema = z
  .object({ values: z.array(valueSchema).optional(), before: z.boolean().optional() })
  .strict();

const structuredQuerySchema = z
  .object({
    select: z.object({ fields: z.array(fieldReferenceSchema).optional() }).strict().optional(),
    from: z
      .array(
        z
          .object({ collectionId: z.string().optional(), allDescendants: z.boolean().optional() })
          .strict()
      )
      .optional(),
    where: jsonObjectSchema.optional(),
    orderBy: z
      .array(
        z
          .object({
            field: fieldReferenceSchema.optional(),
            direction: z.enum(["DIRECTION_UNSPECIFIED", "ASCENDING", "DESCENDING"]).optional(),
          })
          .strict()
      )
      .optional(),
    startAt: cursorSchema.optional(),
    endAt: cursorSchema.optional(),
    offset: z.number().int().optional(),
    limit: z.number().int().optional(),
  })
  .strict();

const targetSchema = z
  .object({
    documents: z.object({ documents: z.array(z.string()).optional() }).strict().optional(),
    query: z
      .object({ parent: z.string().optional(), structuredQuery: structuredQuerySchema.optional() })
      .strict()
      .optional(),
    readTime: z.string().optional(),
    resumeToken: z.string().optional(),
    targetId: z.number().int().optional(),
    once: z.boolean().optional(),
    expectedCount: z.number().int().optional(),
  })
  .strict();

const databaseSchema = z
  .object({
    name: z.string().optional(),
    locationId: z.string().optional(),
    type: z.enum(["DATABASE_TYPE_UNSPECIFIED", "FIRESTORE_NATIVE", "DATASTORE_MODE"]).optional(),
    concurrencyMode: z
      .enum(["CONCURRENCY_MODE_UNSPECIFIED", "OPTIMISTIC", "PESSIMISTIC", "OPTIMISTIC_WITH_ENTITY_GROUPS"])
      .optional(),
    appEngineIntegrationMode: z
      .enum(["APP_ENGINE_INTEGRATION_MODE_UNSPECIFIED", "ENABLED", "DISABLED"])
      .optional(),
    pointInTimeRecoveryEnablement: z
      .enum([
        "POINT_IN_TIME_RECOVERY_ENABLEMENT_UNSPECIFIED",
        "POINT_IN_TIME_RECOVERY_ENABLED",
        "POINT_IN_TIME_RECOVERY_DISABLED",
      ])
      .optional(),
    deleteProtectionState: z
      .enum([
        "DELETE_PROTECTION_STATE_UNSPECIFIED",
        "DELETE_PROTECTION_DISABLED",
        "DELETE_PROTECTION_ENABLED",
      ])
      .optional(),
    etag: z.string().optional(),
  })
  .strict();

const backupScheduleSchema = z
  .object({
    name: z.string().optional(),
    retention: z.string().optional(),
    dailyRecurrence: z.object({}).strict().optional(),
    weeklyRecurrence: z
      .object({
        day: z
          .enum([
            "DAY_OF_WEEK_UNSPECIFIED",
            "MONDAY",
            "TUESDAY",
            "WEDNESDAY",
            "THURSDAY",
            "FRIDAY",
            "SATURDAY",
            "SUNDAY",
          ])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const indexFieldSchema = z
  .object({
    fieldPath: z.string().optional(),
    order: z.enum(["ORDER_UNSPECIFIED", "ASCENDING", "DESCENDING"]).optional(),
    arrayConfig: z.enum(["ARRAY_CONFIG_UNSPECIFIED", "CONTAINS"]).optional(),
    vectorConfig: z
      .object({
        dimension: z.number().int().optional(),
        flat: z.object({}).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const indexSchema = z
  .object({
    name: z.string().optional(),
    queryScope: z
      .enum(["QUERY_SCOPE_UNSPECIFIED", "COLLECTION", "COLLECTION_GROUP", "COLLECTION_RECURSIVE"])
      .optional(),
    apiScope: z.enum(["ANY_API", "DATASTORE_MODE_API"]).optional(),
    fields: z.array(indexFieldSchema).optional(),
    state: z.enum(["STATE_UNSPECIFIED", "CREATING", "READY", "NEEDS_REPAIR"]).optional(),
  })
  .strict();

const emptyRequestSchema = z.object({}).strict();

/** Query parameter schemas keyed by their OpenAPI parameter name. */
const QUERY_FIELDS: Record<string, z.ZodTypeAny> = {
  "$.xgafv": z.enum(["1", "2"]).optional(),
  access_token: z.string().optional(),
  alt: z.enum(["json", "media", "proto"]).optional(),
  callback: z.string().optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().optional(),
  upload_protocol: z.string().optional(),
  uploadType: z.string().optional(),
  "currentDocument.exists": z.boolean().optional(),
  "currentDocument.updateTime": z.string().optional(),
  "mask.fieldPaths": z.array(z.string()).optional(),
  "updateMask.fieldPaths": z.array(z.string()).optional(),
  readTime: z.string().optional(),
  transaction: z.string().optional(),
  filter: z.string().optional(),
  pageSize: z.number().int().optional(),
  pageToken: z.string().optional(),
  databaseId: z.string().optional(),
  orderBy: z.string().optional(),
  showMissing: z.boolean().optional(),
  documentId: z.string().optional(),
};

/** Global Google API query parameters present on every path of the document. */
const COMMON_QUERY_KEYS: readonly string[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "upload_protocol",
  "uploadType",
];

interface EndpointDef {
  readonly operationId: string;
  readonly summary: string;
  readonly method: "GET" | "POST" | "PATCH" | "DELETE";
  readonly path: string;
  readonly pathKeys: readonly string[];
  readonly queryKeys: readonly string[];
  readonly bodySchema: z.ZodTypeAny | null;
}

/** Every operation of the Firestore OpenAPI document, one entry per tool. */
const ENDPOINTS: readonly EndpointDef[] = [
  {
    operationId: "firestore.projects.databases.documents.batchGet",
    summary: "Gets multiple documents (POST /v1/{database}/documents:batchGet).",
    method: "POST",
    path: "/v1/{database}/documents:batchGet",
    pathKeys: ["database"],
    queryKeys: [],
    bodySchema: z
      .object({
        documents: z.array(z.string()).optional(),
        mask: documentMaskSchema.optional(),
        transaction: z.string().optional(),
        newTransaction: transactionOptionsSchema.optional(),
        readTime: z.string().optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.batchWrite",
    summary: "Applies a batch of write operations (POST /v1/{database}/documents:batchWrite).",
    method: "POST",
    path: "/v1/{database}/documents:batchWrite",
    pathKeys: ["database"],
    queryKeys: [],
    bodySchema: z
      .object({
        writes: z.array(writeSchema).optional(),
        labels: z.record(z.string(), z.string()).optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.beginTransaction",
    summary: "Starts a new transaction (POST /v1/{database}/documents:beginTransaction).",
    method: "POST",
    path: "/v1/{database}/documents:beginTransaction",
    pathKeys: ["database"],
    queryKeys: [],
    bodySchema: z.object({ options: transactionOptionsSchema.optional() }).strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.commit",
    summary: "Commits a transaction, optionally updating documents (POST /v1/{database}/documents:commit).",
    method: "POST",
    path: "/v1/{database}/documents:commit",
    pathKeys: ["database"],
    queryKeys: [],
    bodySchema: z
      .object({
        writes: z.array(writeSchema).optional(),
        transaction: z.string().optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.listen",
    summary: "Listens to document changes over the WebChannel stream (POST /v1/{database}/documents:listen).",
    method: "POST",
    path: "/v1/{database}/documents:listen",
    pathKeys: ["database"],
    queryKeys: [],
    bodySchema: z
      .object({
        addTarget: targetSchema.optional(),
        removeTarget: z.number().int().optional(),
        labels: z.record(z.string(), z.string()).optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.rollback",
    summary: "Rolls back a transaction (POST /v1/{database}/documents:rollback).",
    method: "POST",
    path: "/v1/{database}/documents:rollback",
    pathKeys: ["database"],
    queryKeys: [],
    bodySchema: z.object({ transaction: z.string().optional() }).strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.write",
    summary: "Streams batches of document updates and deletes (POST /v1/{database}/documents:write).",
    method: "POST",
    path: "/v1/{database}/documents:write",
    pathKeys: ["database"],
    queryKeys: [],
    bodySchema: z
      .object({
        streamId: z.string().optional(),
        writes: z.array(writeSchema).optional(),
        streamToken: z.string().optional(),
        labels: z.record(z.string(), z.string()).optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.locations.backups.delete",
    summary: "Deletes a backup (DELETE /v1/{name}).",
    method: "DELETE",
    path: "/v1/{name}",
    pathKeys: ["name"],
    queryKeys: ["currentDocument.exists", "currentDocument.updateTime"],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.locations.backups.get",
    summary: "Gets information about a backup (GET /v1/{name}).",
    method: "GET",
    path: "/v1/{name}",
    pathKeys: ["name"],
    queryKeys: ["mask.fieldPaths", "readTime", "transaction"],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.documents.patch",
    summary: "Updates or inserts a document (PATCH /v1/{name}).",
    method: "PATCH",
    path: "/v1/{name}",
    pathKeys: ["name"],
    queryKeys: [
      "currentDocument.exists",
      "currentDocument.updateTime",
      "mask.fieldPaths",
      "updateMask.fieldPaths",
    ],
    bodySchema: documentSchema,
  },
  {
    operationId: "firestore.projects.locations.list",
    summary: "Lists information about the supported locations (GET /v1/{name}/locations).",
    method: "GET",
    path: "/v1/{name}/locations",
    pathKeys: ["name"],
    queryKeys: ["filter", "pageSize", "pageToken"],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.operations.list",
    summary: "Lists long-running operations matching a filter (GET /v1/{name}/operations).",
    method: "GET",
    path: "/v1/{name}/operations",
    pathKeys: ["name"],
    queryKeys: ["filter", "pageSize", "pageToken"],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.operations.cancel",
    summary: "Starts asynchronous cancellation of an operation (POST /v1/{name}:cancel).",
    method: "POST",
    path: "/v1/{name}:cancel",
    pathKeys: ["name"],
    queryKeys: [],
    bodySchema: emptyRequestSchema,
  },
  {
    operationId: "firestore.projects.databases.exportDocuments",
    summary: "Exports a copy of documents to Cloud Storage (POST /v1/{name}:exportDocuments).",
    method: "POST",
    path: "/v1/{name}:exportDocuments",
    pathKeys: ["name"],
    queryKeys: [],
    bodySchema: z
      .object({
        collectionIds: z.array(z.string()).optional(),
        namespaceIds: z.array(z.string()).optional(),
        outputUriPrefix: z.string().optional(),
        snapshotTime: z.string().optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.importDocuments",
    summary: "Imports documents from Cloud Storage (POST /v1/{name}:importDocuments).",
    method: "POST",
    path: "/v1/{name}:importDocuments",
    pathKeys: ["name"],
    queryKeys: [],
    bodySchema: z
      .object({
        collectionIds: z.array(z.string()).optional(),
        inputUriPrefix: z.string().optional(),
        namespaceIds: z.array(z.string()).optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.backupSchedules.list",
    summary: "Lists backup schedules of a database (GET /v1/{parent}/backupSchedules).",
    method: "GET",
    path: "/v1/{parent}/backupSchedules",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.backupSchedules.create",
    summary: "Creates a backup schedule on a database (POST /v1/{parent}/backupSchedules).",
    method: "POST",
    path: "/v1/{parent}/backupSchedules",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: backupScheduleSchema,
  },
  {
    operationId: "firestore.projects.locations.backups.list",
    summary: "Lists all the backups of a location (GET /v1/{parent}/backups).",
    method: "GET",
    path: "/v1/{parent}/backups",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.list",
    summary: "Lists all the databases in a project (GET /v1/{parent}/databases).",
    method: "GET",
    path: "/v1/{parent}/databases",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.create",
    summary: "Creates a database (POST /v1/{parent}/databases).",
    method: "POST",
    path: "/v1/{parent}/databases",
    pathKeys: ["parent"],
    queryKeys: ["databaseId"],
    bodySchema: databaseSchema,
  },
  {
    operationId: "firestore.projects.databases.restore",
    summary: "Creates a new database by restoring from a backup (POST /v1/{parent}/databases:restore).",
    method: "POST",
    path: "/v1/{parent}/databases:restore",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: z
      .object({
        backup: z.string().optional(),
        databaseId: z.string().optional(),
        databaseSnapshot: z
          .object({ database: z.string().optional(), snapshotTime: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.collectionGroups.fields.list",
    summary: "Lists field configuration and metadata (GET /v1/{parent}/fields).",
    method: "GET",
    path: "/v1/{parent}/fields",
    pathKeys: ["parent"],
    queryKeys: ["filter", "pageSize", "pageToken"],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.collectionGroups.indexes.list",
    summary: "Lists composite indexes (GET /v1/{parent}/indexes).",
    method: "GET",
    path: "/v1/{parent}/indexes",
    pathKeys: ["parent"],
    queryKeys: ["filter", "pageSize", "pageToken"],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.collectionGroups.indexes.create",
    summary: "Creates a composite index (POST /v1/{parent}/indexes).",
    method: "POST",
    path: "/v1/{parent}/indexes",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: indexSchema,
  },
  {
    operationId: "firestore.projects.databases.documents.listDocuments",
    summary: "Lists documents of a collection (GET /v1/{parent}/{collectionId}).",
    method: "GET",
    path: "/v1/{parent}/{collectionId}",
    pathKeys: ["parent", "collectionId"],
    queryKeys: [
      "mask.fieldPaths",
      "orderBy",
      "pageSize",
      "pageToken",
      "readTime",
      "showMissing",
      "transaction",
    ],
    bodySchema: null,
  },
  {
    operationId: "firestore.projects.databases.documents.createDocument",
    summary: "Creates a new document (POST /v1/{parent}/{collectionId}).",
    method: "POST",
    path: "/v1/{parent}/{collectionId}",
    pathKeys: ["parent", "collectionId"],
    queryKeys: ["documentId", "mask.fieldPaths"],
    bodySchema: documentSchema,
  },
  {
    operationId: "firestore.projects.databases.documents.listCollectionIds",
    summary: "Lists all collection IDs underneath a document (POST /v1/{parent}:listCollectionIds).",
    method: "POST",
    path: "/v1/{parent}:listCollectionIds",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: z
      .object({
        pageSize: z.number().int().optional(),
        pageToken: z.string().optional(),
        readTime: z.string().optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.partitionQuery",
    summary: "Partitions a query into parallel cursors (POST /v1/{parent}:partitionQuery).",
    method: "POST",
    path: "/v1/{parent}:partitionQuery",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: z
      .object({
        structuredQuery: structuredQuerySchema.optional(),
        partitionCount: z.string().optional(),
        pageToken: z.string().optional(),
        pageSize: z.number().int().optional(),
        readTime: z.string().optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.runAggregationQuery",
    summary: "Runs an aggregation query (POST /v1/{parent}:runAggregationQuery).",
    method: "POST",
    path: "/v1/{parent}:runAggregationQuery",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: z
      .object({
        structuredAggregationQuery: z
          .object({
            structuredQuery: structuredQuerySchema.optional(),
            aggregations: z
              .array(
                z
                  .object({
                    alias: z.string().optional(),
                    count: z.object({ upTo: z.string().optional() }).strict().optional(),
                    sum: z.object({ field: fieldReferenceSchema.optional() }).strict().optional(),
                    avg: z.object({ field: fieldReferenceSchema.optional() }).strict().optional(),
                  })
                  .strict()
              )
              .optional(),
          })
          .strict()
          .optional(),
        transaction: z.string().optional(),
        newTransaction: transactionOptionsSchema.optional(),
        readTime: z.string().optional(),
      })
      .strict(),
  },
  {
    operationId: "firestore.projects.databases.documents.runQuery",
    summary: "Runs a structured query (POST /v1/{parent}:runQuery).",
    method: "POST",
    path: "/v1/{parent}:runQuery",
    pathKeys: ["parent"],
    queryKeys: [],
    bodySchema: z
      .object({
        structuredQuery: structuredQuerySchema.optional(),
        transaction: z.string().optional(),
        newTransaction: transactionOptionsSchema.optional(),
        readTime: z.string().optional(),
      })
      .strict(),
  },
];

function textResult(data: unknown): McpToolResult {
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

function toQueryValue(value: unknown): QueryMap[string] {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === "object" ? JSON.stringify(item) : String(item)));
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return JSON.stringify(value);
}

function buildInputSchema(def: EndpointDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of def.pathKeys) {
    shape[key] = z.string().min(1).describe(`Path parameter \`${key}\` of ${def.path}.`);
  }
  for (const key of [...def.queryKeys, ...COMMON_QUERY_KEYS]) {
    shape[key] = QUERY_FIELDS[key] ?? z.string().optional();
  }
  if (def.bodySchema !== null) {
    shape["body"] = def.bodySchema.describe(`JSON request body for ${def.operationId}.`);
  }
  return z.object(shape).strict();
}

function buildTool(def: EndpointDef, client: FirestoreClient): McpTool {
  const schema = buildInputSchema(def);
  return {
    name: def.operationId.replace(/\./g, "_"),
    description: def.summary,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return errorResult(new Error(detail));
      }
      const data: Record<string, unknown> = parsed.data;
      const pathParams: Record<string, string> = {};
      for (const key of def.pathKeys) {
        pathParams[key] = String(data[key]);
      }
      const query: QueryMap = {};
      for (const key of def.queryKeys) {
        const value = toQueryValue(data[key]);
        if (value !== undefined) {
          query[key] = value;
        }
      }
      const body = data["body"] as JsonValue | undefined;
      try {
        const result = await client.request(def.method, def.path, { pathParams, query, body });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FirestoreClient): readonly McpTool[] {
  return ENDPOINTS.map((def) => buildTool(def, client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FirestoreClient): McpServer {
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
      if (tool === undefined) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FirestoreClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FirestoreClient());
