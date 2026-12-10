import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type GoogleCommonParams, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Datastore API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-datastore-v1-openapi";
const SERVER_VERSION = "v1";

const commonSchema = z
  .object({
    dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback name"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return an indented response"),
    quotaUser: z.string().max(40).optional().describe("Quota identifier for the caller"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict();

const listSchema = commonSchema
  .extend({
    filter: z.string().optional().describe("Server-side filter expression"),
    pageSize: z.number().int().nonnegative().optional().describe("Maximum number of items to return"),
    pageToken: z.string().optional().describe("Token from a previous List request"),
  })
  .strict();

const projectSchema = { projectId: z.string().min(1).describe("Project ID against which to make the request") };

const jsonBody = z.record(z.unknown()).describe("Request body as a JSON object");

function operationSchema(paths: Record<string, z.ZodTypeAny>): z.ZodObject<z.ZodRawShape> {
  return commonSchema.extend(paths).strict();
}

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

function common(input: Record<string, unknown>): GoogleCommonParams {
  const out: GoogleCommonParams = {};
  if (input.dollarXgafv === "1" || input.dollarXgafv === "2") out.dollarXgafv = input.dollarXgafv;
  if (typeof input.accessToken === "string") out.accessToken = input.accessToken;
  if (input.alt === "json" || input.alt === "media" || input.alt === "proto") out.alt = input.alt;
  if (typeof input.callback === "string") out.callback = input.callback;
  if (typeof input.fields === "string") out.fields = input.fields;
  if (typeof input.key === "string") out.key = input.key;
  if (typeof input.oauthToken === "string") out.oauthToken = input.oauthToken;
  if (typeof input.prettyPrint === "boolean") out.prettyPrint = input.prettyPrint;
  if (typeof input.quotaUser === "string") out.quotaUser = input.quotaUser;
  if (typeof input.uploadProtocol === "string") out.uploadProtocol = input.uploadProtocol;
  if (typeof input.uploadType === "string") out.uploadType = input.uploadType;
  return out;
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

function bodyOf(parsed: Record<string, unknown>): JsonObject {
  const body = parsed.body;
  if (body !== null && typeof body === "object" && !Array.isArray(body)) {
    return body as JsonObject;
  }
  return {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const listIndexesSchema = listSchema.extend(projectSchema).strict();
  const createIndexSchema = operationSchema({ ...projectSchema, body: jsonBody });
  const indexIdSchema = operationSchema({
    ...projectSchema,
    indexId: z.string().min(1).describe("Resource ID of the index"),
  });
  const projectBodySchema = operationSchema({ ...projectSchema, body: jsonBody });
  const nameSchema = operationSchema({ name: z.string().min(1).describe("Operation resource name") });
  const listOperationsSchema = listSchema.extend({ name: z.string().min(1).describe("Parent resource name") }).strict();
  const cancelSchema = operationSchema({ name: z.string().min(1).describe("Operation resource name to cancel") });

  const bodyCall =
    (method: string, toolPath: string) =>
    (schema: z.ZodTypeAny) =>
    (input: unknown): Promise<McpToolResult> =>
      run(schema, input, async (parsed: Record<string, unknown>): Promise<unknown> => {
        const commonParams = common(parsed);
        const projectId = String(parsed.projectId);
        const body = bodyOf(parsed);
        const dispatch: Record<string, (id: string, payload: JsonObject) => Promise<unknown>> = {
          [":allocateIds"]: (id, payload) => client.allocateIds(id, payload, { common: commonParams }),
          [":beginTransaction"]: (id, payload) => client.beginTransaction(id, payload, { common: commonParams }),
          [":commit"]: (id, payload) => client.commit(id, payload, { common: commonParams }),
          [":export"]: (id, payload) => client.exportEntities(id, payload, { common: commonParams }),
          [":import"]: (id, payload) => client.importEntities(id, payload, { common: commonParams }),
          [":lookup"]: (id, payload) => client.lookup(id, payload, { common: commonParams }),
          [":reserveIds"]: (id, payload) => client.reserveIds(id, payload, { common: commonParams }),
          [":rollback"]: (id, payload) => client.rollback(id, payload, { common: commonParams }),
          [":runAggregationQuery"]: (id, payload) => client.runAggregationQuery(id, payload, { common: commonParams }),
          [":runQuery"]: (id, payload) => client.runQuery(id, payload, { common: commonParams }),
        };
        const handler = dispatch[toolPath];
        if (!handler) {
          throw new Error(`Unsupported operation: ${method} ${toolPath}`);
        }
        return handler(projectId, body);
      });

  return [
    {
      name: "list_indexes",
      description: "Lists the composite indexes of a project that match the specified filters.",
      method: "GET",
      path: "/v1/projects/{projectId}/indexes",
      operationId: "datastore.projects.indexes.list",
      inputSchema: listIndexesSchema,
      handler: (input) =>
        run(listIndexesSchema, input, async (parsed) =>
          client.listIndexes(
            parsed.projectId,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { common: common(parsed) }
          )
        ),
    },
    {
      name: "create_index",
      description: "Creates the specified composite index, returning a long-running operation.",
      method: "POST",
      path: "/v1/projects/{projectId}/indexes",
      operationId: "datastore.projects.indexes.create",
      inputSchema: createIndexSchema,
      handler: (input) =>
        run(createIndexSchema, input, async (parsed) =>
          client.createIndex(parsed.projectId, bodyOf(parsed), { common: common(parsed) })
        ),
    },
    {
      name: "delete_index",
      description: "Deletes an existing index that is in READY or ERROR state.",
      method: "DELETE",
      path: "/v1/projects/{projectId}/indexes/{indexId}",
      operationId: "datastore.projects.indexes.delete",
      inputSchema: indexIdSchema,
      handler: (input) =>
        run(indexIdSchema, input, async (parsed) =>
          client.deleteIndex(parsed.projectId, parsed.indexId, { common: common(parsed) })
        ),
    },
    {
      name: "get_index",
      description: "Gets a single composite index by its resource ID.",
      method: "GET",
      path: "/v1/projects/{projectId}/indexes/{indexId}",
      operationId: "datastore.projects.indexes.get",
      inputSchema: indexIdSchema,
      handler: (input) =>
        run(indexIdSchema, input, async (parsed) =>
          client.getIndex(parsed.projectId, parsed.indexId, { common: common(parsed) })
        ),
    },
    {
      name: "allocate_ids",
      description: "Allocates IDs for the given keys, useful for referencing an entity before it is inserted.",
      method: "POST",
      path: "/v1/projects/{projectId}:allocateIds",
      operationId: "datastore.projects.allocateIds",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":allocateIds")(projectBodySchema),
    },
    {
      name: "begin_transaction",
      description: "Begins a new Datastore transaction and returns its identifier.",
      method: "POST",
      path: "/v1/projects/{projectId}:beginTransaction",
      operationId: "datastore.projects.beginTransaction",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":beginTransaction")(projectBodySchema),
    },
    {
      name: "commit",
      description: "Commits a transaction, optionally creating, deleting or modifying entities.",
      method: "POST",
      path: "/v1/projects/{projectId}:commit",
      operationId: "datastore.projects.commit",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":commit")(projectBodySchema),
    },
    {
      name: "export_entities",
      description: "Exports a copy of all or a subset of entities to another storage system asynchronously.",
      method: "POST",
      path: "/v1/projects/{projectId}:export",
      operationId: "datastore.projects.export",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":export")(projectBodySchema),
    },
    {
      name: "import_entities",
      description: "Imports entities into Datastore, overwriting existing entities with the same key.",
      method: "POST",
      path: "/v1/projects/{projectId}:import",
      operationId: "datastore.projects.import",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":import")(projectBodySchema),
    },
    {
      name: "lookup",
      description: "Looks up entities by key.",
      method: "POST",
      path: "/v1/projects/{projectId}:lookup",
      operationId: "datastore.projects.lookup",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":lookup")(projectBodySchema),
    },
    {
      name: "reserve_ids",
      description: "Prevents the supplied keys' IDs from being auto-allocated by Datastore.",
      method: "POST",
      path: "/v1/projects/{projectId}:reserveIds",
      operationId: "datastore.projects.reserveIds",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":reserveIds")(projectBodySchema),
    },
    {
      name: "rollback",
      description: "Rolls back a transaction.",
      method: "POST",
      path: "/v1/projects/{projectId}:rollback",
      operationId: "datastore.projects.rollback",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":rollback")(projectBodySchema),
    },
    {
      name: "run_aggregation_query",
      description: "Runs an aggregation query over the entities of a project.",
      method: "POST",
      path: "/v1/projects/{projectId}:runAggregationQuery",
      operationId: "datastore.projects.runAggregationQuery",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":runAggregationQuery")(projectBodySchema),
    },
    {
      name: "run_query",
      description: "Queries for entities.",
      method: "POST",
      path: "/v1/projects/{projectId}:runQuery",
      operationId: "datastore.projects.runQuery",
      inputSchema: projectBodySchema,
      handler: bodyCall("POST", ":runQuery")(projectBodySchema),
    },
    {
      name: "delete_operation",
      description: "Deletes a long-running operation, indicating the client is no longer interested in its result.",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "datastore.projects.operations.delete",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.deleteOperation(parsed.name, { common: common(parsed) })),
    },
    {
      name: "get_operation",
      description: "Gets the latest state of a long-running operation.",
      method: "GET",
      path: "/v1/{name}",
      operationId: "datastore.projects.operations.get",
      inputSchema: nameSchema,
      handler: (input) =>
        run(nameSchema, input, async (parsed) => client.getOperation(parsed.name, { common: common(parsed) })),
    },
    {
      name: "list_operations",
      description: "Lists operations that match the specified filter in the request.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "datastore.projects.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed) =>
          client.listOperations(
            parsed.name,
            { filter: parsed.filter, pageSize: parsed.pageSize, pageToken: parsed.pageToken },
            { common: common(parsed) }
          )
        ),
    },
    {
      name: "cancel_operation",
      description: "Starts asynchronous cancellation on a long-running operation.",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "datastore.projects.operations.cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed) => client.cancelOperation(parsed.name, { common: common(parsed) })),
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
