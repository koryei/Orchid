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

/** Query parameter values supported by Google APIs: scalars or repeated lists. */
const queryValueSchema = z.union([
  z.string().max(2048),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string().max(2048), z.number()])).max(500),
]);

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
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildInputSchema(spec: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(spec.path)) {
    shape[name] = z
      .string()
      .min(1)
      .max(1024)
      .describe(`Path parameter \`${name}\` of ${spec.path}`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe(
      "Query parameters such as filter, orderBy, pageSize, pageToken, updateMask, partnerId or advertiserId"
    );
  if (spec.method !== "GET" && spec.method !== "DELETE") {
    shape.body = bodySchema.optional().describe("JSON request body of the operation");
  }
  return z.object(shape).strict();
}

interface ParsedInput {
  readonly pathParams: Readonly<Record<string, PathValue>>;
  readonly query: Readonly<Record<string, QueryValue>> | undefined;
  readonly body: BodyValue | undefined;
}

function readInput(input: unknown): ParsedInput {
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error("Tool input must be an object");
  }
  const record = input as Record<string, unknown>;
  const pathParams: Record<string, PathValue> = {};
  for (const [key, value] of Object.entries(record)) {
    if (key === "query" || key === "body") {
      continue;
    }
    if (typeof value === "string" || typeof value === "number") {
      pathParams[key] = value;
    }
  }
  const query = record.query as Record<string, QueryValue> | undefined;
  const body = record.body as BodyValue | undefined;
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
        let parsed: z.infer<typeof inputSchema>;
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DisplayVideoClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DisplayVideoClient());

export type { ClientOptions };
