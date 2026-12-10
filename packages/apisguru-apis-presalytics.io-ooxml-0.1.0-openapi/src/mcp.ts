import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type CallOptions,
  type ClientOptions,
  type EndpointSpec,
  type HttpMethod,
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
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the OOXML Automation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-presalytics.io-ooxml-0.1.0-openapi";
const SERVER_VERSION = "0.1.0";

interface ToolParam {
  readonly name: string;
  readonly kind: "path" | "query";
  readonly schema: z.ZodTypeAny;
}

function pathParamSchema(name: string): z.ZodTypeAny {
  return name.toLowerCase().includes("type_id")
    ? z.number().int().describe(`Integer type id for the {${name}} path segment`)
    : z.string().min(1).describe(`Value for the {${name}} path segment`);
}

/** Query parameters documented for an operation. */
function queryParamsFor(endpoint: EndpointSpec): ToolParam[] {
  if (endpoint.path.startsWith("/Documents/Download/")) {
    return [
      {
        name: "orginal",
        kind: "query",
        schema: z.boolean().optional().describe("Return the original upload (true) or the updated document (false)"),
      },
    ];
  }
  if (endpoint.method === "GET" && endpoint.path.includes("/OpenOfficeXml/")) {
    return [
      {
        name: "updated",
        kind: "query",
        schema: z.boolean().optional().describe("Return the actively updated xml (true, default) or the original (false)"),
      },
    ];
  }
  if (endpoint.method === "GET" && endpoint.path.includes("/Svg/")) {
    return [
      {
        name: "use_cache",
        kind: "query",
        schema: z.boolean().optional().describe("Serve cached svg when available (true) or force a refresh (false)"),
      },
    ];
  }
  return [];
}

function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

function hasBody(endpoint: EndpointSpec): boolean {
  return endpoint.method === "PUT" || endpoint.method === "POST";
}

function bodySchema(endpoint: EndpointSpec): z.ZodTypeAny {
  if (endpoint.path === "/Documents") {
    return z.unknown().describe("Multipart form data containing the file to upload and its storyId");
  }
  if (endpoint.path.startsWith("/Documents/Clone/")) {
    return z
      .object({
        id: z.string().uuid().optional().describe("Source document id"),
        storyId: z.string().uuid().describe("Target story id for the cloned document"),
      })
      .passthrough()
      .describe("Document clone payload");
  }
  return z
    .object({})
    .passthrough()
    .describe(`JSON body for ${endpoint.method} ${endpoint.path}`);
}

function buildSchema(endpoint: EndpointSpec, params: readonly ToolParam[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of params) {
    shape[param.name] = param.schema;
  }
  if (hasBody(endpoint)) {
    shape.body = bodySchema(endpoint).optional();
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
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

function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null) {
    return value as Record<string, unknown>;
  }
  return {};
}

function toCallOptions(args: unknown, params: readonly ToolParam[], includeBody: boolean): CallOptions {
  const record = asRecord(args);
  const pathParams: Record<string, PathValue> = {};
  const query: Record<string, QueryValue> = {};
  for (const param of params) {
    const raw = record[param.name];
    if (param.kind === "path") {
      if (typeof raw === "string" || typeof raw === "number") {
        pathParams[param.name] = raw;
      }
      continue;
    }
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      query[param.name] = raw;
    }
  }
  const options: CallOptions = { pathParams, query };
  if (includeBody && record.body !== undefined) {
    return { ...options, body: record.body };
  }
  return options;
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const params: ToolParam[] = [
    ...pathParamNames(endpoint.path).map((name): ToolParam => ({
      name,
      kind: "path",
      schema: pathParamSchema(name),
    })),
    ...queryParamsFor(endpoint),
  ];
  const schema = buildSchema(endpoint, params);
  const includeBody = hasBody(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} — ${endpoint.operationId}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) =>
        client.call(endpoint.method, endpoint.path, toCallOptions(parsed, params, includeBody))
      ),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const index = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
