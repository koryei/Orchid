/**
 * Shared MCP plumbing for the IP Messaging server.
 *
 * Tool names, strict input schemas, argument guards and the server facade are
 * assembled here from one endpoint row, so a package only declares its domain
 * vocabulary (per-operation extra fields) and its handler.
 */
import { z } from "zod";
import type { McpServer, McpTool, ToolInvoke } from "./tool-types";

/** Maximum accepted length for a free-form text field (attributes, bodies). */
export const MAX_ARG_TEXT = 65_536;

/** Maximum accepted length for a short string field (names, URLs, identities). */
export const MAX_ARG_SHORT = 4_096;

/** Maximum accepted length for an opaque paging/role token. */
export const MAX_ARG_TOKEN = 2_048;

/** Maximum number of entries accepted in a list argument. */
export const MAX_ARG_LIST = 128;

/** Maximum accepted JSON nesting depth of a tool argument object. */
export const MAX_ARG_DEPTH = 8;

/** Maximum accepted serialized size (bytes) of a tool argument object. */
export const MAX_ARG_BYTES = 1_048_576;

/** Maximum accepted length of a resource identifier path parameter. */
export const MAX_ARG_SID = 256;

/** Keys that could pollute an object prototype if merged blindly. */
const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Bounded free-form text. */
export const longText = z.string().max(MAX_ARG_TEXT);

/** Bounded short text. */
export const shortText = z.string().max(MAX_ARG_SHORT);

/** Bounded list of short strings. */
export const stringList = z.array(z.string().max(MAX_ARG_SHORT)).max(MAX_ARG_LIST);

/** Non-empty resource identifier. */
export const sid = z.string().min(1).max(MAX_ARG_SID);

/** Bounded opaque paging token. */
export const pageToken = z.string().max(MAX_ARG_TOKEN);

/** Paging parameters accepted by every list operation. */
export const pageQuery: Record<string, z.ZodTypeAny> = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).max(1_000_000).optional(),
  PageToken: pageToken.optional(),
};

/**
 * Reject hostile tool arguments before they reach a Zod schema or the SDK:
 * excessive nesting, excessive serialized size, and prototype-polluting keys.
 */
export function assertSafeArgs(args: unknown): void {
  let bytes = 0;
  const walk = (value: unknown, depth: number): void => {
    if (depth > MAX_ARG_DEPTH) {
      throw new Error(`Tool arguments exceed the maximum depth of ${MAX_ARG_DEPTH}`);
    }
    if (value === null || value === undefined) {
      bytes += 4;
      return;
    }
    const kind = typeof value;
    if (kind === "string") {
      bytes += (value as string).length;
      return;
    }
    if (kind === "number" || kind === "boolean" || kind === "bigint") {
      bytes += String(value).length;
      return;
    }
    if (Array.isArray(value)) {
      bytes += 2;
      for (const item of value) walk(item, depth + 1);
      return;
    }
    if (kind === "object") {
      bytes += 2;
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        if (POLLUTION_KEYS.has(key)) {
          throw new Error(`Illegal object key in tool arguments: ${key}`);
        }
        bytes += key.length + 3;
        walk(item, depth + 1);
      }
      if (bytes > MAX_ARG_BYTES) {
        throw new Error(`Tool arguments exceed the maximum size of ${MAX_ARG_BYTES} bytes`);
      }
      return;
    }
    throw new Error(`Unsupported tool argument type: ${kind}`);
  };
  walk(args, 0);
}

/** One OpenAPI operation exposed as an MCP tool. */
export interface ToolEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** `ListCredential` becomes the snake-case tool name `list_credential`. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Unique `{placeholder}` names of a path template, in declaration order. */
export function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) names.push(name);
  }
  return names;
}

/** Build the strict input schema of one tool from its path params and extra fields. */
export function toolSchema(
  path: string,
  extra: Record<string, z.ZodTypeAny> = {}
): z.ZodType<unknown, z.ZodTypeDef, unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = sid.describe(`Path parameter ${name}`);
  }
  for (const [key, value] of Object.entries(extra)) {
    shape[key] = value;
  }
  return z.object(shape).strict();
}

/** Build one MCP tool from an endpoint row, its extra schema fields and a handler. */
export function makeTool<C, E extends ToolEndpoint>(
  endpoint: E,
  extra: Record<string, z.ZodTypeAny>,
  invoke: ToolInvoke<C>
): McpTool<C> {
  const inputSchema = toolSchema(endpoint.path, extra);
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (client: C, args: unknown): Promise<unknown> => {
      assertSafeArgs(args);
      const parsed = inputSchema.parse(args) as Record<string, unknown>;
      return invoke(client, parsed);
    },
  };
}

/** Build the tool catalogue of every endpoint row. */
export function buildTools<C, E extends ToolEndpoint>(
  endpoints: readonly E[],
  extras: Readonly<Record<string, Record<string, z.ZodTypeAny>>>,
  invoke: (client: C, endpoint: E, params: Record<string, unknown>) => Promise<unknown>
): McpTool<C>[] {
  return endpoints.map((endpoint) =>
    makeTool<C, E>(endpoint, extras[endpoint.operationId] ?? {}, (client, params) =>
      invoke(client, endpoint, params)
    )
  );
}

/** Look up a tool by its MCP name. */
export function findTool<C>(tools: readonly McpTool<C>[], name: string): McpTool<C> | undefined {
  return tools.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool<C>(
  tools: readonly McpTool<C>[],
  client: C,
  name: string,
  args: unknown
): Promise<unknown> {
  const tool = findTool(tools, name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name.slice(0, 128)}`);
  }
  assertSafeArgs(args);
  return tool.handler(client, args);
}

/** Create an MCP server facade bound to the given client. */
export function createServer<C>(tools: readonly McpTool<C>[], client: C): McpServer<C> {
  return {
    tools,
    callTool: (name, args) => callTool(tools, client, name, args),
  };
}
