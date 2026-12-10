import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";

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

const SERVER_NAME = "apisguru-apis-googleapis.com-datastore-v1beta3-openapi";
const SERVER_VERSION = "0.0.1";

const systemParamsSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return an indented response"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket for the request"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol for media requests"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media requests"),
  })
  .strict();

const requestSchema = z
  .object({
    projectId: z.string().min(1).describe("Required. The ID of the project against which to make the request."),
    body: z
      .record(z.unknown())
      .optional()
      .describe("JSON request body matching the operation's Datastore request message."),
    systemParams: systemParamsSchema.optional().describe("Optional Google API system query parameters."),
  })
  .strict();

type RequestInput = z.infer<typeof requestSchema>;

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

async function run(
  input: unknown,
  execute: (parsed: RequestInput) => Promise<JsonObject>
): Promise<McpToolResult> {
  let parsed: RequestInput;
  try {
    parsed = requestSchema.parse(input);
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
      name: "datastore_projects_allocate_ids",
      description:
        "Allocates IDs for the given keys, useful for referencing an entity before it is inserted (POST :allocateIds).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:allocateIds",
      operationId: "datastore.projects.allocateIds",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) => client.allocateIds(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })),
    },
    {
      name: "datastore_projects_begin_transaction",
      description: "Begins a new transaction and returns its transaction identifier (POST :beginTransaction).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:beginTransaction",
      operationId: "datastore.projects.beginTransaction",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) =>
          client.beginTransaction(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })
        ),
    },
    {
      name: "datastore_projects_commit",
      description: "Commits a transaction, optionally creating, deleting or modifying entities (POST :commit).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:commit",
      operationId: "datastore.projects.commit",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) => client.commit(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })),
    },
    {
      name: "datastore_projects_lookup",
      description: "Looks up entities by key and returns found, missing and deferred results (POST :lookup).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:lookup",
      operationId: "datastore.projects.lookup",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) => client.lookup(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })),
    },
    {
      name: "datastore_projects_reserve_ids",
      description: "Prevents the supplied keys' IDs from being auto-allocated by Cloud Datastore (POST :reserveIds).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:reserveIds",
      operationId: "datastore.projects.reserveIds",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) => client.reserveIds(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })),
    },
    {
      name: "datastore_projects_rollback",
      description: "Rolls back a transaction, releasing its locks (POST :rollback).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:rollback",
      operationId: "datastore.projects.rollback",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) => client.rollback(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })),
    },
    {
      name: "datastore_projects_run_aggregation_query",
      description: "Runs an aggregation query such as COUNT, SUM or AVG over entities (POST :runAggregationQuery).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:runAggregationQuery",
      operationId: "datastore.projects.runAggregationQuery",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) =>
          client.runAggregationQuery(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })
        ),
    },
    {
      name: "datastore_projects_run_query",
      description: "Queries for entities using a structured query or GQL (POST :runQuery).",
      method: "POST",
      path: "/v1beta3/projects/{projectId}:runQuery",
      operationId: "datastore.projects.runQuery",
      inputSchema: requestSchema,
      handler: (input) =>
        run(input, (parsed) => client.runQuery(parsed.projectId, parsed.body, { systemParams: parsed.systemParams })),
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
