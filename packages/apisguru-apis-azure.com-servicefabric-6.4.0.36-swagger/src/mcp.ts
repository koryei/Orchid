import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type InvokeOptions,
  type QueryInput,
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

/** Semantic MCP server exposing every operation of the Service Fabric APIs. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-6.4.0.36-swagger";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])).min(1),
]);

function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

function schemaFor(spec: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(spec.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\` of ${spec.path}`);
  }
  shape["query"] = z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters, e.g. { \"timeout\": 60 }");
  shape["body"] = z.unknown().optional().describe("JSON request body sent to the operation");
  shape["headers"] = z.record(z.string()).optional().describe("Extra HTTP headers for this call");
  return z.object(shape).strict();
}

function toRecord(value: unknown): Record<string, unknown> {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function toQuery(value: unknown): QueryInput | undefined {
  if (value === undefined) {
    return undefined;
  }
  const record = toRecord(value);
  const query: Record<string, string | number | boolean | readonly (string | number)[]> = {};
  for (const [key, entry] of Object.entries(record)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      query[key] = entry;
    } else if (Array.isArray(entry)) {
      const items = entry.filter((item): item is string | number => typeof item === "string" || typeof item === "number");
      query[key] = items;
    }
  }
  return query;
}

function toHeaders(value: unknown): Record<string, string> | undefined {
  if (value === undefined) {
    return undefined;
  }
  const headers: Record<string, string> = {};
  for (const [key, entry] of Object.entries(toRecord(value))) {
    if (typeof entry === "string") {
      headers[key] = entry;
    }
  }
  return headers;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function toolNameFor(operationId: string, used: Set<string>): string {
  const base =
    operationId
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replace(/[^A-Za-z0-9]+/g, "_")
      .toLowerCase()
      .replace(/^_+|_+$/g, "") || "operation";
  let name = base;
  let suffix = 2;
  while (used.has(name)) {
    name = `${base}_${suffix}`;
    suffix += 1;
  }
  used.add(name);
  return name;
}

function makeHandler(client: OrchidClient, spec: EndpointSpec, schema: z.ZodTypeAny) {
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input ?? {});
    if (!parsed.success) {
      return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
    }
    const raw = toRecord(parsed.data);
    const pathParams: Record<string, string | number> = {};
    for (const name of pathParamNames(spec.path)) {
      const value = raw[name];
      if (typeof value === "string" || typeof value === "number") {
        pathParams[name] = value;
      }
    }
    const options: InvokeOptions = { pathParams };
    const query = toQuery(raw["query"]);
    if (query) {
      options.query = query;
    }
    const headers = toHeaders(raw["headers"]);
    if (headers) {
      options.headers = headers;
    }
    if (raw["body"] !== undefined) {
      options.body = raw["body"];
    }
    try {
      return textResult(await client.send(spec.method, spec.path, options));
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((spec) => {
    const inputSchema = schemaFor(spec);
    return {
      name: toolNameFor(spec.operationId, used),
      description: `${spec.operationId}: ${spec.method} ${spec.path} on the Service Fabric gateway.`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: makeHandler(client, spec, inputSchema),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
