import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";
import { assertSafePayload, isHostilePathValue, redact } from "./guard";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the NetBox API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-netboxdemo.com-2.4-openapi";
const SERVER_VERSION = "2.4";
const MAX_PATH_PARAMS = 8;
const MAX_QUERY_KEYS = 64;
const MAX_QUERY_VALUE = 2_048;
const MAX_TOOL_NAME = 200;
const MAX_MESSAGE = 300;

const pathParams = (path: string): string[] =>
  [...path.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0)
    .slice(0, MAX_PATH_PARAMS);

const safeString = (label: string, max: number, min = 0): z.ZodType<string> =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !/[\r\n\u0000]/.test(value), `${label} must not contain control characters`);

const queryValue = z.union([safeString("query value", MAX_QUERY_VALUE), z.number(), z.boolean()]);

const queryKey = safeString("query key", 128).refine(
  (key) => key !== "__proto__" && key !== "constructor" && key !== "prototype",
  { message: "Illegal query key" }
);

const pathValue = z
  .union([safeString("path value", 512, 1), z.number()])
  .refine((value) => !isHostilePathValue(String(value)), { message: "Illegal path parameter" });

const queryRecord = z.record(queryKey, queryValue).refine((record) => Object.keys(record).length <= MAX_QUERY_KEYS, {
  message: "Too many query parameters",
});

const jsonBody = z
  .union([z.record(z.string(), z.unknown()), z.array(z.unknown())])
  .refine((value) => {
    try {
      assertSafePayload(value);
      return true;
    } catch {
      return false;
    }
  }, "Unsafe JSON payload");

function schemaFor(path: string): z.ZodTypeAny {
  const names = pathParams(path);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    pathShape[name] = pathValue.describe(`Path parameter ${name}`);
  }
  const base = z
    .object({
      query: queryRecord.optional().describe("Query string parameters"),
      body: jsonBody.optional().describe("JSON request body"),
    })
    .strict();
  return names.length === 0 ? base : base.extend({ path: z.object(pathShape).strict() }).strict();
}

function toolName(endpoint: EndpointSpec): string {
  const slug = endpoint.operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${endpoint.method.toLowerCase()}_${slug}`;
}

function toolDescription(endpoint: EndpointSpec): string {
  return `${endpoint.method} ${endpoint.path} (${endpoint.operationId}) on the NetBox API.`;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data === undefined || data === null) {
    text = "OK";
  } else {
    text = JSON.stringify(data) ?? "OK";
  }
  return { content: [{ type: "text", text: text.slice(0, MAX_QUERY_VALUE) }] };
}

/** Error envelope that never echoes credentials or control characters. */
function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const clean = redact(raw.replace(/[\r\n\t]+/g, " ").trim(), secrets).slice(0, MAX_MESSAGE);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${clean}` : clean }],
    isError: true,
  };
}

interface ParsedInput {
  readonly path?: Record<string, string | number>;
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: Record<string, unknown> | unknown[];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = schemaFor(endpoint.path);
    return {
      name: toolName(endpoint),
      description: toolDescription(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error("Invalid tool input"));
        }
        const value = parsed.data as ParsedInput;
        try {
          return textResult(
            await client.request(endpoint.method, endpoint.path, {
              path: value.path,
              query: value.query,
              body: value.body,
            })
          );
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      const tool = typeof name === "string" && name.length <= MAX_TOOL_NAME ? byName.get(name) : undefined;
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
