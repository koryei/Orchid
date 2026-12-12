import type { z } from "zod";
import { ARTIFACT_HEADER_KEYS, ApiError, pathParamNames, toHeaders } from "./client-impl";
import { OrchidClient } from "./client";
import { redactAuthTokens } from "./guards";
import { toolName } from "./naming";
import { ROUTES } from "./routes";
import { bodyField, operationSchema } from "./schemas";
import type { HeaderParams, PathParams } from "./types";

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

/** Semantic MCP server exposing every operation of the Apicurio Registry API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** MCP server identity. */
export const SERVER_NAME = "apisguru-apis-apicurio.local-registry-2.4.x-openapi";
/** MCP server version. */
export const SERVER_VERSION = "0.0.1";

const MAX_TEXT_CHARS = 256 * 1024;
const HEADER_KEYS: ReadonlySet<string> = new Set<string>(ARTIFACT_HEADER_KEYS);

function boundedText(text: string): string {
  if (text.length <= MAX_TEXT_CHARS) {
    return text;
  }
  return `${text.slice(0, MAX_TEXT_CHARS)}[truncated]`;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: boundedText(redactAuthTokens(text)) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = boundedText(redactAuthTokens(raw));
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Split validated tool input into path, query, header and body parts. */
function bindInput(
  operationId: string,
  template: string,
  input: Record<string, unknown>
): { pathParams: PathParams; query: Record<string, unknown>; headers: HeaderParams; body: unknown } {
  const names = pathParamNames(template);
  const pathParams: PathParams = names.map((name) => {
    const value = input[name];
    return typeof value === "number" ? value : String(value);
  });
  const field = bodyField(operationId);
  const query: Record<string, unknown> = {};
  const headerInput: Record<string, string> = {};
  let body: unknown;
  for (const [key, value] of Object.entries(input)) {
    if (names.includes(key) || value === undefined) {
      continue;
    }
    if (key === field) {
      body = value;
      continue;
    }
    if (HEADER_KEYS.has(key)) {
      headerInput[key] = String(value);
      continue;
    }
    query[key] = value;
  }
  return { pathParams, query, headers: toHeaders(headerInput), body };
}

/** Build one MCP tool from a route row. */
function buildTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const schema = operationSchema(operationId, path);
  return {
    name: toolName(operationId),
    description: `${operationId}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const bound = bindInput(operationId, path, parsed.data as Record<string, unknown>);
      try {
        const data = await client.dispatch<unknown>({
          method,
          path,
          pathParams: bound.pathParams,
          query: bound.query,
          headers: bound.headers,
          body: bound.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
