import { z } from "zod";
import {
  ApiError,
  DisplayVideoClient,
  SDK_ENDPOINTS,
  type BodyValue,
  type ClientOptions,
  type EndpointSpec,
  type Json,
  type PathValue,
  type QueryValue,
} from "./client";
import { MAX_DEPTH, isPlainObject, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Display & Video 360 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-displayvideo-v2-openapi";
const SERVER_VERSION = "v2";

/** Maximum length of a single query value accepted by the MCP schemas. */
const MAX_QUERY_VALUE_LENGTH = 2048;
/** Maximum number of query entries accepted by the MCP schemas. */
const MAX_QUERY_KEYS = 100;
/** Maximum number of values in one repeated query parameter. */
const MAX_QUERY_LIST = 100;

/** Query parameter values supported by Google APIs: scalars or repeated lists. */
const queryValueSchema = z.union([
  z.string().max(MAX_QUERY_VALUE_LENGTH),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string().max(MAX_QUERY_VALUE_LENGTH), z.number()])).max(MAX_QUERY_LIST),
]);

const querySchema = z
  .record(queryValueSchema)
  .refine((value) => Object.keys(value).length <= MAX_QUERY_KEYS, {
    message: `At most ${MAX_QUERY_KEYS} query parameters are allowed`,
  })
  .refine((value) => !Object.hasOwn(value, "__proto__"), {
    message: "Illegal query parameter name",
  });

/** Real JSON payloads accepted as request bodies. */
const bodySchema = z.union([
  z.record(z.unknown()),
  z.array(z.unknown()),
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

function toolName(operationId: string): string {
  return operationId
    .replace(/^displayvideo\./, "")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function textResult(data: Json): McpToolResult {
  if (data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

/** Maximum nesting depth of a parsed input, measured iteratively (no recursion). */
function depthOf(value: unknown): number {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  let max = 1;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    max = Math.max(max, current.depth);
    const node = current.node;
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: current.depth + 1 });
    } else if (isPlainObject(node)) {
      for (const key of Object.keys(node)) stack.push({ node: node[key], depth: current.depth + 1 });
    }
  }
  return max;
}

function buildInputSchema(spec: EndpointSpec): z.ZodType<Record<string, unknown>> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(spec.path)) {
    shape[name] = z
      .string()
      .min(1)
      .max(1024)
      .describe(`Path parameter \`${name}\` of ${spec.path}`);
  }
  shape.query = querySchema
    .optional()
    .describe(
      "Query parameters such as filter, orderBy, pageSize, pageToken, updateMask, partnerId or advertiserId"
    );
  if (spec.method !== "GET" && spec.method !== "DELETE") {
    shape.body = bodySchema.optional().describe("JSON request body of the operation");
  }
  return z
    .object(shape)
    .strict()
    .refine((input) => depthOf(input) <= MAX_DEPTH, {
      message: `Input nesting deeper than ${MAX_DEPTH} levels is rejected`,
    });
}

interface ParsedInput {
  readonly pathParams: Readonly<Record<string, PathValue>>;
  readonly query: Readonly<Record<string, QueryValue>> | undefined;
  readonly body: BodyValue | undefined;
}

function readInput(input: Record<string, unknown>): ParsedInput {
  const pathParams: Record<string, PathValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (key === "query" || key === "body") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number") {
      pathParams[key] = value;
    }
  }
  const rawQuery = input.query;
  const query: Record<string, QueryValue> | undefined = isPlainObject(rawQuery)
    ? (Object.fromEntries(
        Object.entries(rawQuery).filter(
          ([key]) => key !== "__proto__" && key !== "constructor" && key !== "prototype"
        )
      ) as Record<string, QueryValue>)
    : undefined;
  const rawBody = input.body;
  const body = rawBody === undefined || rawBody === null ? undefined : (rawBody as BodyValue);
  return { pathParams, query, body };
}

/** Build one MCP tool per OpenAPI operation of the SDK. */
export function createMcpTools(client: DisplayVideoClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => {
    const inputSchema = buildInputSchema(spec);
    return {
      name: toolName(spec.operationId),
      description: `${spec.method} ${spec.path} — ${spec.operationId} on the Display & Video 360 API.`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: Record<string, unknown>;
        try {
          parsed = inputSchema.parse(input);
        } catch (error) {
          return errorResult(error);
        }
        const { pathParams, query, body } = readInput(parsed);
        try {
          const data = await client.request(spec.method, spec.path, {
            pathParams,
            ...(query ? { query } : {}),
            ...(body === undefined ? {} : { body }),
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DisplayVideoClient): McpServer {
  const tools = createMcpTools(client);
  const index = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = index.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DisplayVideoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DisplayVideoClient());

export type { ClientOptions };
