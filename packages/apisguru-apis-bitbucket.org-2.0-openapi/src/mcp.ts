import { z } from "zod";
import {
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type PathParams,
  type QueryParams,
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

/** Summary of a tool as reported by `listTools()`. */
export interface McpToolSummary {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Bitbucket Cloud API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolSummary[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bitbucket.org-2.0-openapi";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM_PATTERN = /\{([^}]+)\}/g;

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);
const queryValueSchema = z.union([scalarSchema, z.null()]);
const queryEntrySchema = z.union([queryValueSchema, z.array(scalarSchema)]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PATH_PARAM_PATTERN)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Strict Zod schema for one endpoint: path params plus optional query/body/headers. */
export function buildInputSchema(template: string): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter {${name}}`);
  }
  shape["query"] = z
    .record(queryEntrySchema)
    .optional()
    .describe("Query string parameters (array values are repeated)");
  shape["body"] = z.unknown().optional().describe("JSON request body");
  shape["headers"] = z
    .record(z.string())
    .optional()
    .describe("Additional request headers for this call");
  return z.object(shape).strict();
}

function toPathParams(value: unknown, names: readonly string[]): PathParams {
  const out: Record<string, string | number> = {};
  if (!isRecord(value)) {
    return out;
  }
  for (const name of names) {
    const entry = value[name];
    if (typeof entry === "string" || typeof entry === "number") {
      out[name] = entry;
    }
  }
  return out;
}

function toQueryParams(value: unknown): QueryParams {
  const out: Record<string, string | number | boolean | null | readonly (string | number | boolean)[]> =
    {};
  if (!isRecord(value)) {
    return out;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    } else if (entry === null) {
      out[key] = null;
    } else if (Array.isArray(entry)) {
      const items: (string | number | boolean)[] = [];
      for (const item of entry) {
        if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
          items.push(item);
        }
      }
      out[key] = items;
    }
  }
  return out;
}

function toHeaders(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRecord(value)) {
    return out;
  }
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") {
      out[key] = entry;
    }
  }
  return out;
}

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function humanize(operationId: string): string {
  const spaced = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Build the MCP tool for a single OpenAPI operation, bound to a client. */
export function createTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const names = pathParamNames(endpoint.path);
  const inputSchema = buildInputSchema(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input === undefined ? {} : input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        const data = await client.call(endpoint.operationId, {
          path: toPathParams(input, names),
          query: toQueryParams(isRecord(input) ? input["query"] : undefined),
          headers: toHeaders(isRecord(input) ? input["headers"] : undefined),
          body: isRecord(input) ? input["body"] : undefined,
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
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
