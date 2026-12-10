import { z } from "zod";
import {
  ApiError,
  OAuth2Client,
  SDK_ENDPOINTS,
  type ClientOptions,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the OAuth2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-oauth2-v2-openapi";
const SERVER_VERSION = "v2";

/** Path parameter: a plain identifier, never a traversal or control sequence. */
const pathParam = z
  .string()
  .min(1)
  .max(512)
  .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, "must be a plain identifier")
  .describe("Path parameter value");

/** Query parameter: scalar JSON value. */
const queryValue = z.union([z.string().max(4096), z.number(), z.boolean()]);

/** Common Google API query parameters. */
const standardQuery = {
  alt: z.literal("json").optional().describe("Data format for the response."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying the calling project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Opaque string representing a user for quota purposes (max 40 characters)."),
  userIp: z.string().optional().describe("Deprecated; use quotaUser instead."),
};

/** Schema of `POST /oauth2/v2/tokeninfo`. */
const tokeninfoInput = z
  .object({
    query: z
      .object({
        access_token: z.string().optional().describe("Access token to inspect."),
        id_token: z.string().optional().describe("ID token to inspect."),
        ...standardQuery,
      })
      .strict()
      .optional()
      .describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

/** Shared schema of the userinfo operations. */
const userinfoInput = z
  .object({
    query: z.object({ ...standardQuery }).strict().optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
  })
  .strict();

/** Generic schema used for operations without a dedicated shape. */
const toolInput = z
  .object({
    path: z.record(z.string(), pathParam).optional().describe("Path parameters by name"),
    query: z.record(z.string(), queryValue).optional().describe("Query parameters by name"),
    body: z.unknown().optional().describe("JSON request body"),
    signal: z.custom<AbortSignal>((value) => typeof value === "object" && value !== null).optional(),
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

/** Convert an operation id such as `oauth2.userinfo.get` into `userinfo_get`. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "oauth2" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function schemaFor(operationId: string): z.ZodTypeAny {
  if (operationId === "oauth2.tokeninfo") {
    return tokeninfoInput;
  }
  if (operationId === "oauth2.userinfo.get" || operationId === "oauth2.userinfo.v2.me.get") {
    return userinfoInput;
  }
  return toolInput;
}

function readQuery(input: unknown): Record<string, QueryValue> | undefined {
  if (typeof input !== "object" || input === null) {
    return undefined;
  }
  const candidate = (input as { query?: unknown }).query;
  if (typeof candidate !== "object" || candidate === null) {
    return undefined;
  }
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(candidate as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  return query;
}

function readPath(input: unknown): Record<string, PathValue> | undefined {
  if (typeof input !== "object" || input === null) {
    return undefined;
  }
  const candidate = (input as { path?: unknown }).path;
  if (typeof candidate !== "object" || candidate === null) {
    return undefined;
  }
  const params: Record<string, PathValue> = {};
  for (const [key, value] of Object.entries(candidate as Record<string, unknown>)) {
    if (typeof value === "string" || typeof value === "number") {
      params[key] = value;
    }
  }
  return params;
}

function readBody(input: unknown): unknown {
  if (typeof input !== "object" || input === null) {
    return undefined;
  }
  return (input as { body?: unknown }).body;
}

function readSignal(input: unknown): AbortSignal | undefined {
  if (typeof input !== "object" || input === null) {
    return undefined;
  }
  const candidate = (input as { signal?: unknown }).signal;
  return candidate instanceof AbortSignal ? candidate : undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OAuth2Client): readonly McpTool[] {
  const used = new Map<string, number>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = toolNameFor(endpoint.operationId);
    const seen = used.get(base) ?? 0;
    used.set(base, seen + 1);
    const name = seen === 0 ? base : `${base}_${seen + 1}`;
    const inputSchema = schemaFor(endpoint.operationId);
    return {
      name,
      description: `Call ${endpoint.operationId} (${endpoint.method} ${endpoint.path}) on the Google OAuth2 API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const data = await client.call<JsonObject>(endpoint.operationId, {
            path: readPath(parsed.data),
            query: readQuery(parsed.data),
            body: readBody(parsed.data),
            signal: readSignal(parsed.data),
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
export function createMcpServer(client: OAuth2Client): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OAuth2Client());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OAuth2Client());

export type { ClientOptions };
