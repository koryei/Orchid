import { z } from "zod";
import {
  ApiError,
  FecruClient,
  SDK_ENDPOINTS,
  pathParamNames,
  type ClientOptions,
  type EndpointSpec,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the Fisheye Crucible API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fecru.local-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

/** Kind of a query-string parameter declared by the OpenAPI document. */
type ParamKind = "string" | "boolean" | "integer";

const R = "/rest-service-fecru";

/** Query parameters declared per OpenAPI operation, keyed by `METHOD path`. */
const QUERY_PARAMS: Record<string, Record<string, ParamKind>> = {
  [`GET ${R}/admin/groups/`]: { prefix: "string" },
  [`GET ${R}/admin/permission-schemes`]: { name: "string" },
  [`POST ${R}/admin/permission-schemes`]: { copyFrom: "string" },
  [`GET ${R}/admin/permission-schemes/{name}/anonymous-users`]: { action: "string" },
  [`GET ${R}/admin/permission-schemes/{name}/groups`]: { name: "string", action: "string" },
  [`GET ${R}/admin/permission-schemes/{name}/logged-in-users`]: { action: "string" },
  [`GET ${R}/admin/permission-schemes/{name}/review-roles`]: { name: "string", action: "string" },
  [`GET ${R}/admin/permission-schemes/{name}/users`]: { name: "string", action: "string" },
  [`GET ${R}/admin/projects`]: {
    name: "string",
    key: "string",
    defaultRepositoryName: "string",
    permissionSchemeName: "string",
  },
  [`DELETE ${R}/admin/projects/{key}`]: { deleteProjectReviews: "boolean" },
  [`GET ${R}/admin/repositories`]: { type: "string", enabled: "boolean", started: "boolean" },
  [`POST ${R}/admin/repositories-v1/{repository}/reindex-reviews`]: { synchronous: "boolean" },
  [`POST ${R}/admin/repositories-v1/{repository}/reindex-source`]: { clone: "boolean" },
  [`POST ${R}/admin/repositories-v1/{repository}/rescan-metadata`]: { from: "integer", to: "integer" },
  [`POST ${R}/admin/repositories-v1/{repository}/scan`]: { synchronous: "boolean" },
  [`PUT ${R}/admin/repositories/{repository}/incremental-index`]: { wait: "boolean" },
  [`PUT ${R}/admin/repositories/{repository}/reindex-source`]: { clone: "boolean" },
  [`PUT ${R}/admin/repositories/{repository}/rescan-metadata`]: { from: "string", to: "string" },
};

function paramSchema(kind: ParamKind): z.ZodTypeAny {
  if (kind === "boolean") {
    return z.boolean().optional();
  }
  if (kind === "integer") {
    return z.number().int().optional();
  }
  return z.string().min(1).optional();
}

/** Strict Zod schema for one operation: path params, query params and body. */
export function endpointSchema(endpoint: EndpointSpec): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.union([z.string().min(1), z.number()]).describe(`Path parameter "${name}"`);
  }
  const query = QUERY_PARAMS[`${endpoint.method} ${endpoint.path}`] ?? {};
  for (const [name, kind] of Object.entries(query)) {
    shape[name] = paramSchema(kind).describe(`Query parameter "${name}"`);
  }
  if (endpoint.method !== "GET") {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function toolName(endpoint: EndpointSpec): string {
  const raw = `${endpoint.method}_${endpoint.path}`;
  const cleaned = raw.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
  return cleaned.length > 0 ? cleaned : "root";
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function execute(
  schema: z.ZodTypeAny,
  input: unknown,
  run: (value: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await run(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FecruClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = endpointSchema(endpoint);
    const pathNames = pathParamNames(endpoint.path);
    const queryNames = Object.keys(QUERY_PARAMS[`${endpoint.method} ${endpoint.path}`] ?? {});
    return {
      name: toolName(endpoint),
      description: `Execute ${endpoint.method} ${endpoint.path} (operationId: ${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input) =>
        execute(schema, input, async (value) => {
          const pathParams: Record<string, string | number> = {};
          for (const name of pathNames) {
            const raw = value[name];
            if (typeof raw === "string" || typeof raw === "number") {
              pathParams[name] = raw;
            }
          }
          const query: Record<string, QueryValue> = {};
          for (const name of queryNames) {
            const raw = value[name];
            if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
              query[name] = raw;
            }
          }
          return client.request(endpoint.method, endpoint.path, {
            pathParams,
            query,
            body: value.body,
          });
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FecruClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FecruClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FecruClient());

export type { ClientOptions };
