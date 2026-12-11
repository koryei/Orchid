import { z } from "zod";
import { ApiError, BrandLoversClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

/**
 * Semantic MCP server for the BrandLovers Marketplace API.
 *
 * Every tool is generated from the SDK route table: path parameters become
 * required Zod fields, GET operations get the pagination fields, write
 * operations get a body field. Handlers are wired to the SDK client, so the
 * tool catalogue covers 100% of the OpenAPI operations.
 */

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

/** Semantic MCP server exposing every operation of the BrandLovers Marketplace API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-brandlovers.com-1.0.0-swagger";
const SERVER_VERSION = "1.0.0";

const authField = {
  authorization: z
    .string()
    .min(1)
    .optional()
    .describe("Authorization token overriding the token configured on the client"),
};

const pageFields = {
  offset: z.number().int().min(0).optional().describe("Number of items to skip, the list starts at zero"),
  limit: z.number().int().min(1).optional().describe("Number of items to return"),
};

/** Status filters that are enums in the OpenAPI document, keyed by operation. */
const statusFields: Readonly<Record<string, z.ZodTypeAny>> = {
  listTickets: z
    .enum(["OPEN", "REOPENED", "CLOSED"])
    .optional()
    .describe("Filter by ticket status"),
  listShippedShipments: z
    .enum(["NEW", "APPROVED", "DECLINED", "PENDING"])
    .optional()
    .describe("Filter by product status"),
  listDeliveredShipments: z.string().optional().describe("Filter by shipment status"),
};

const bodyField = z
  .unknown()
  .describe("JSON request body of the operation, validated by the API on the server side");

function pathKeys(path: string): string[] {
  return path
    .split("{")
    .slice(1)
    .map((chunk) => chunk.slice(0, chunk.indexOf("}")));
}

function snakeCase(value: string): string {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function humanize(operationId: string): string {
  return operationId.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
}

function hasBody(method: string): boolean {
  return method === "POST" || method === "PUT" || method === "PATCH";
}

/** Shape of the tool input, generated from the path template and method. */
function inputShape(endpoint: EndpointSpec): {
  schema: z.ZodTypeAny;
  pathParams: readonly string[];
  hasQuery: boolean;
  takesBody: boolean;
} {
  const pathParams = pathKeys(endpoint.path);
  const hasQuery = endpoint.method === "GET";
  const takesBody = hasBody(endpoint.method);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of pathParams) {
    shape[key] = z.string().min(1).describe(`Path parameter ${key} of ${endpoint.path}`);
  }
  if (hasQuery) {
    Object.assign(shape, pageFields);
    const status = statusFields[endpoint.operationId];
    if (status) {
      shape.status = status;
    }
  }
  if (takesBody) {
    shape.body = bodyField;
  }
  Object.assign(shape, authField);
  return { schema: z.object(shape).strict(), pathParams, hasQuery, takesBody };
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "OK" : typeof data === "string" ? data : JSON.stringify(data);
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

function pick(source: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (source[key] !== undefined) {
      out[key] = source[key];
    }
  }
  return out;
}

/** Build one MCP tool per OpenAPI operation, bound to an SDK client. */
export function createMcpTools(client: BrandLoversClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const { schema, pathParams, hasQuery, takesBody } = inputShape(endpoint);
    const name = snakeCase(endpoint.operationId);
    const handler = async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const queryKeys = hasQuery ? Object.keys(pageFields).concat("status") : [];
      const args: unknown[] = [];
      if (pathParams.length > 0) {
        args.push(pick(values, pathParams));
      }
      if (hasQuery) {
        args.push(pick(values, queryKeys));
      }
      if (takesBody) {
        args.push(values.body);
      }
      args.push({ authorization: values.authorization });
      try {
        const operation = client.op(endpoint.operationId);
        return textResult(await operation.call(...args));
      } catch (error) {
        return errorResult(error);
      }
    };
    return {
      name,
      description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path} on the BrandLovers Marketplace API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler,
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BrandLoversClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BrandLoversClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BrandLoversClient());

export type { ClientOptions };
