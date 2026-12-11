import { z } from "zod";
import { ApiError, HealthIdClient } from "./client";
import { ROUTES, type Route } from "./endpoints";
import type { CallOptions } from "./types";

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

/** Semantic MCP server exposing every operation of the Health ID Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ndhm.gov.in-ndhm-healthid-1.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Parsed shape shared by every tool input schema. */
export interface ToolInput {
  readonly token?: string;
  readonly acceptLanguage?: string;
  readonly healthId?: string;
  readonly stateCode?: string;
  readonly body?: Record<string, unknown>;
}

/** Convert a camelCase SDK method name to snake_case. */
export function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Stable MCP tool name for a route. */
export function toolName(route: Route): string {
  return `${snakeCase(route.name)}_${route.method.toLowerCase()}`;
}

/** Path parameter names of a route (`{id}` -> `id`). */
function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    names.push(match[1] ?? "");
  }
  return names;
}

/** Build the strict Zod input schema for a route from its method and path. */
export function schemaFor(route: Route): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    token: z.string().min(1).optional().describe("Auth token sent as the X-Token header"),
    acceptLanguage: z.string().min(1).optional().describe("Accept-Language header, defaults to en-US"),
    healthId: z.string().min(1).optional().describe("Health-ID header value, e.g. demo@ndhm"),
  };
  for (const param of pathParams(route.path)) {
    shape[param] = z.string().min(1).describe(`Path parameter ${param}`);
  }
  if (route.args === "body") {
    shape.body = z.record(z.string(), z.unknown()).describe(`JSON request body for ${route.method} ${route.path}`);
  }
  if (route.args === "query") {
    shape.stateCode = z.string().min(1).describe("LGD state code used as the stateCode query parameter");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data ?? null) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Invoke a typed SDK method by name without duplicating per-endpoint plumbing. */
function invoke(client: HealthIdClient, method: string, args: readonly unknown[]): Promise<unknown> {
  const surface = client as unknown as Record<string, ((...rest: unknown[]) => Promise<unknown>) | undefined>;
  const fn = surface[method];
  if (typeof fn !== "function") {
    return Promise.reject(new Error(`Unknown SDK method: ${method}`));
  }
  return fn.apply(client, [...args]);
}

/** Build one MCP tool bound to a client and a route. */
export function buildTool(client: HealthIdClient, route: Route): McpTool {
  const inputSchema = schemaFor(route);
  return {
    name: toolName(route),
    description: `${route.operationId}: ${route.method} ${route.path}`,
    method: route.method,
    path: route.path,
    operationId: route.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const value = parsed.data as ToolInput;
      const options: CallOptions = {
        token: value.token,
        acceptLanguage: value.acceptLanguage,
        healthId: value.healthId,
      };
      const args: unknown[] =
        route.args === "body" ? [value.body, options] : route.args === "query" ? [value.stateCode, options] : [options];
      try {
        return textResult(await invoke(client, route.name, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: HealthIdClient): readonly McpTool[] {
  return ROUTES.map((route) => buildTool(client, route));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HealthIdClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HealthIdClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HealthIdClient());
