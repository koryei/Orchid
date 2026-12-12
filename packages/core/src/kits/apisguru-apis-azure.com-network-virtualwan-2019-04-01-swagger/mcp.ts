/**
 * Semantic MCP server exposing every VirtualWAN operation as a tool.
 *
 * Each tool is generated from the shared route table: its strict Zod input
 * schema is assembled from the path parameters of its template (plus the body
 * schema for verbs that carry one) and its handler calls the matching SDK
 * method. Tool names follow the snake_case convention used across the factory.
 */
import { z } from "zod";
import { ROUTES, routeParams, type Row } from "./endpoints";
import { ApiError, VirtualWanClient, redactSecrets } from "./client";
import { bodySchemaFor, pathParamSchema } from "./schemas";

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

/** Semantic MCP server exposing every operation of the Azure VirtualWAN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Default MCP server identity. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-virtualwan-2019-04-01-swagger";

/** Default MCP server version. */
export const SERVER_VERSION = "0.0.1";

const MAX_TOOL_TEXT = 64 * 1024;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** `P2sVpnGateways_ListByResourceGroup` -> `p2s_vpn_gateways_list_by_resource_group`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `P2sVpnGateways_ListByResourceGroup` -> `p2sVpnGatewaysListByResourceGroup`. */
export function methodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

/**
 * Serialise tool output defensively: drop prototype-pollution keys, bound the
 * payload length, and never emit a raw bearer token.
 */
export function safeJsonText(data: unknown): string {
  if (typeof data === "string") {
    return redactSecrets(data).slice(0, MAX_TOOL_TEXT);
  }
  let text: string;
  try {
    text = JSON.stringify(data ?? null, (key, value: unknown) => (FORBIDDEN_KEYS.has(key) ? undefined : value)) ?? "null";
  } catch {
    text = "[unserialisable payload]";
  }
  return redactSecrets(text).slice(0, MAX_TOOL_TEXT);
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: safeJsonText(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Strict input schema of one route: path parameters plus an optional body. */
export function schemaFor(row: Row): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of routeParams(row[2])) {
    shape[name] = pathParamSchema(name);
  }
  if (row[4].includes("b")) {
    shape.body = bodySchemaFor(row[1], row[2]);
  }
  return z.object(shape).strict();
}

/** Calls one generated SDK method by its camel-cased operation id. */
function invoke(client: VirtualWanClient, row: Row, parsed: Record<string, unknown>): Promise<unknown> {
  const method = (client as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[row[0]];
  if (method === undefined) {
    throw new Error(`Unknown operation: ${row[3]}`);
  }
  const args: unknown[] = routeParams(row[2]).map((name) => parsed[name]);
  if (row[4].includes("b")) {
    args.push(parsed.body);
  }
  return method.apply(client, args);
}

/** Build one MCP tool from a route row, bound to a specific SDK client. */
export function buildTool(client: VirtualWanClient, row: Row): McpTool {
  const [name, method, path, operationId, flags] = row;
  const inputSchema = schemaFor(row);
  return {
    name: toolName(operationId),
    description: `${operationId.replace(/_/g, " ")} (${method} ${path}).`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const data = await invoke(client, [name, method, path, operationId, flags], parsed.data);
        return textResult(data === undefined ? null : data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: VirtualWanClient): readonly McpTool[] {
  return ROUTES.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: VirtualWanClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${safeJsonText(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
