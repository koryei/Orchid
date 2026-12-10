import { z } from "zod";
import { ApiError, PeerTubeClient, type ClientOptions } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the PeerTube API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cpy.re-peertube-5.1.0-openapi";
const SERVER_VERSION = "5.1.0";

/** Scalar values accepted for query parameters. */
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Query string parameters, validated key by key. */
const querySchema = z.record(z.string().min(1), queryValueSchema);

/** Extra request headers, validated value by value. */
const headersSchema = z.record(z.string().min(1), z.string());

/** JSON request body, forwarded verbatim when present. */
const bodySchema = z.unknown();

/** Extract the `{param}` names declared in a path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/**
 * Build a strict Zod input schema for one endpoint: one required string per
 * path parameter plus optional `query`, `headers` and `body` fields.
 */
export function buildInputSchema(entry: EndpointSpec): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {
    query: querySchema.optional().describe("Query string parameters"),
    headers: headersSchema.optional().describe("Extra request headers"),
    body: bodySchema.optional().describe("JSON request body"),
  };
  for (const name of pathParamNames(entry.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}}`);
  }
  return z.object(shape).strict();
}

function toolName(entry: EndpointSpec): string {
  const slug = entry.path
    .replace(/^\/+/, "")
    .replace(/[{}]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/_+$/, "")
    .toLowerCase();
  return `${entry.method.toLowerCase()}_${slug}`;
}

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

type InputShape = z.infer<ReturnType<typeof buildInputSchema>>;

async function run(
  schema: z.ZodObject<z.ZodRawShape, "strict">,
  input: unknown,
  execute: (parsed: InputShape) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: InputShape;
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

/** Build one MCP tool per OpenAPI operation, bound to a specific SDK client. */
export function createMcpTools(client: PeerTubeClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((entry): McpTool => {
    const schema = buildInputSchema(entry);
    const paramNames = pathParamNames(entry.path);
    return {
      name: toolName(entry),
      description: `${entry.operationId}: ${entry.method} ${entry.path} on the PeerTube API.`,
      method: entry.method,
      path: entry.path,
      operationId: entry.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed) => {
          const pathParams: Record<string, string> = {};
          for (const name of paramNames) {
            const value = parsed[name];
            pathParams[name] = typeof value === "string" ? value : String(value ?? "");
          }
          return client.request({
            method: entry.method,
            path: entry.path,
            pathParams: paramNames.length > 0 ? pathParams : undefined,
            query: parsed.query,
            headers: parsed.headers,
            body: parsed.body === undefined ? undefined : { kind: "json", value: parsed.body },
          });
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PeerTubeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PeerTubeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PeerTubeClient());

export type { ClientOptions };
