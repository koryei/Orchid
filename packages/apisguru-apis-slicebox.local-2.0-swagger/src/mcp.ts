import { z } from "zod";
import {
  ApiError,
  SDK_ENDPOINTS,
  SliceboxClient,
  type ClientOptions,
  type HttpMethod,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Slicebox API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-slicebox.local-2.0-swagger";
const SERVER_VERSION = "0.0.1";

/** Human readable tag of the OpenAPI document for each path prefix. */
const RESOURCE_LABELS: readonly (readonly [string, string])[] = [
  ["/anonymization", "anonymization"],
  ["/boxes", "box connections and transactions"],
  ["/destinations", "destinations"],
  ["/directorywatches", "watched directories"],
  ["/filtering", "tag filtering"],
  ["/forwarding", "forwarding rules"],
  ["/images", "DICOM images"],
  ["/import", "import sessions"],
  ["/log", "system logs"],
  ["/metadata", "DICOM meta data"],
  ["/scps", "DICOM storage class providers"],
  ["/scus", "DICOM storage class users"],
  ["/seriestypes", "series types"],
  ["/sources", "data sources"],
  ["/system", "system"],
  ["/transactions", "box transactions"],
  ["/users", "users"],
];

function resourceLabel(path: string): string {
  for (const [prefix, label] of RESOURCE_LABELS) {
    if (path === prefix || path.startsWith(`${prefix}/`)) {
      return label;
    }
  }
  return "slicebox";
}

function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] as string);
}

function toolName(method: string, path: string): string {
  return `${method.toLowerCase()}_${path
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")}`;
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const querySchema = z
  .record(queryValueSchema)
  .describe("Query-string parameters exactly as named by the OpenAPI operation");

const headersSchema = z
  .record(z.string())
  .describe("Additional request headers, e.g. Cookie or Content-Type");

const bodySchema = z
  .unknown()
  .describe("Request body: JSON-serialisable value, string, FormData, Blob or binary buffer");

function buildInputSchema(template: string): z.ZodTypeAny {
  const names = pathParamNames(template);
  const shape: Record<string, z.ZodTypeAny> = {};
  if (names.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of names) {
      pathShape[name] = z
        .union([z.string().min(1), z.number()])
        .describe(`Path parameter {${name}}`);
    }
    shape.path = z
      .object(pathShape)
      .strict()
      .describe(`Path parameters of ${template}`);
  }
  shape.query = querySchema.optional();
  shape.body = bodySchema.optional();
  shape.headers = headersSchema.optional();
  return z.object(shape).strict();
}

interface ParsedInput {
  path?: Readonly<Record<string, string | number>>;
  query?: Readonly<Record<string, string | number | boolean>>;
  body?: unknown;
  headers?: Readonly<Record<string, string>>;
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SliceboxClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const schema = buildInputSchema(endpoint.path);
    return {
      name: toolName(endpoint.method, endpoint.path),
      description: `${endpoint.method} ${endpoint.path} — ${resourceLabel(endpoint.path)} operation of the Slicebox API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as ParsedInput;
        try {
          const result = await client.request(endpoint.method, endpoint.path, {
            pathParams: data.path,
            query: data.query,
            body: data.body,
            headers: data.headers,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SliceboxClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SliceboxClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SliceboxClient());

export type { ClientOptions };
