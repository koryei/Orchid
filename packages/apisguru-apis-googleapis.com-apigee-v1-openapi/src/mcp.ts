import { z } from "zod";
import {
  ApiError,
  ApigeeClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonBody,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Apigee API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-apigee-v1-openapi";
const SERVER_VERSION = "v1";

/** Extracts `{param}` template keys from an OpenAPI path. */
function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Human readable tool name derived from the OpenAPI operationId. */
function toolName(operationId: string): string {
  return operationId.replace(/\./g, "_");
}

/** Strict Zod schema for one operation: required path params, optional query params. */
function inputSchemaFor(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .string()
      .min(1)
      .max(2048)
      .describe(`Path parameter ${name} (resource name, e.g. organizations/my-org)`);
  }
  shape["prettyPrint"] = z.boolean().optional().describe("Return the response with indentation.");
  shape["alt"] = z.enum(["json", "media", "proto"]).optional().describe("Data format for the response.");
  shape["fields"] = z.string().optional().describe("Selector specifying which fields to include in a partial response.");
  shape["quotaUser"] = z.string().max(40).optional().describe("Quota identifier for server-side applications.");
  shape["access_token"] = z.string().optional().describe("OAuth access token supplied as a query parameter.");
  shape["key"] = z.string().optional().describe("API key identifying the calling project.");
  shape["pageSize"] = z.number().int().nonnegative().optional().describe("Maximum number of items to return.");
  shape["pageToken"] = z.string().optional().describe("Token identifying the next page of results.");
  shape["filter"] = z.string().optional().describe("Filter expression applied to the listing.");
  shape["body"] = z.record(z.unknown()).optional().describe("JSON request body for this operation.");
  return z.object(shape).strict();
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

/** Narrows an unknown value to a JSON-serialisable body. */
function isJsonBody(value: unknown): value is JsonBody {
  if (value === null) {
    return true;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return true;
  }
  if (Array.isArray(value)) {
    return value.every(isJsonBody);
  }
  if (typeof value === "object") {
    return Object.values(value as Record<string, unknown>).every(
      (entry) => entry === undefined || isJsonBody(entry)
    );
  }
  return false;
}

function toQueryValue(value: unknown): QueryValue {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return JSON.stringify(value);
}

/** Builds the executable handler for one endpoint. */
function handlerFor(
  client: ApigeeClient,
  method: string,
  path: string,
  schema: z.ZodTypeAny
): (input: unknown) => Promise<McpToolResult> {
  const pathParams = new Set(pathParamNames(path));
  return async (input) => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
    }
    const raw = parsed.data as Record<string, unknown>;
    const params: Record<string, QueryValue> = {};
    const query: Record<string, QueryValue> = {};
    let body: JsonBody | undefined;
    for (const [key, value] of Object.entries(raw)) {
      if (key === "body") {
        if (value !== undefined && !isJsonBody(value)) {
          return errorResult(new Error("body must be a JSON value"));
        }
        body = value;
        continue;
      }
      if (pathParams.has(key)) {
        params[key] = toQueryValue(value);
      } else {
        query[key] = toQueryValue(value);
      }
    }
    try {
      const request = body === undefined ? { query } : { query, body };
      return textResult(await client.request(method, path, params, request));
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ApigeeClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint: EndpointSpec): McpTool => {
    const schema = inputSchemaFor(endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: handlerFor(client, endpoint.method, endpoint.path, schema),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApigeeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApigeeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApigeeClient());

export type { ClientOptions };
