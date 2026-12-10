import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  pathParamNames,
  type ClientOptions,
  type EndpointSpec,
  type RequestParams,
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

/** Semantic MCP server exposing every operation of the Stripe API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-stripe.com-2022-11-15-openapi";
const SERVER_VERSION = "0.0.1";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z.record(z.union([scalar, z.array(scalar)])).optional();
const bodySchema = z.record(z.unknown()).optional();

/** Strict Zod schema for one operation: path params, query and form body. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\``);
  }
  shape.query = querySchema.describe("Query string parameters of the operation");
  if (endpoint.method !== "GET" && endpoint.method !== "HEAD") {
    shape.body = bodySchema.describe("Form-encoded request body fields");
  }
  return z.object(shape).strict();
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

/** Turn a validated tool input into SDK request parameters. */
export function toRequestParams(endpoint: EndpointSpec, input: Record<string, unknown>): RequestParams {
  const path: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    const value = input[name];
    if (value !== undefined && value !== null) {
      path[name] = String(value);
    }
  }
  const params: RequestParams = { path };
  const query = input.query;
  if (query && typeof query === "object") {
    params.query = query as Record<string, string | number | boolean | null | undefined>;
  }
  const body = input.body;
  if (body && typeof body === "object") {
    params.body = body as Record<string, string | number | boolean | null | undefined>;
  }
  return params;
}

function toolNameFor(endpoint: EndpointSpec, taken: Set<string>): string {
  const base = endpoint.operationId;
  let candidate = base;
  let suffix = 2;
  while (taken.has(candidate)) {
    candidate = `${base}_${suffix}`;
    suffix += 1;
  }
  taken.add(candidate);
  return candidate;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const taken = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const name = toolNameFor(endpoint, taken);
    const inputSchema = buildInputSchema(endpoint);
    return {
      name,
      description: `${endpoint.method} ${endpoint.path} — Stripe operation ${endpoint.operationId}.`,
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
          const data = await client.request(
            endpoint.method,
            endpoint.path,
            toRequestParams(endpoint, parsed.data)
          );
          return textResult(data);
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
