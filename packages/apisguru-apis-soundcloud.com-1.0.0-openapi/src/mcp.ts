/**
 * Semantic MCP server exposing every operation of the SoundCloud API.
 *
 * One table row (method, path, operationId) yields one tool: the Zod schema is
 * generated from the path template and the handler dispatches through the
 * generic SDK request function, so no tool is written by hand.
 */
import { OrchidClient } from "./client";
import { schemaFor } from "./schemas";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/endpoints";
import {
  BODY_KIND,
  fill,
  pathNames,
  type BodyKind,
} from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/client-kit";
import { formDataOf } from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/transport";
import {
  humanize,
  run,
  toolName,
  type McpServer,
  type McpTool,
  type McpToolResult,
} from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/mcp-helpers";
import type { QueryValue, TrackUploadPayload } from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/types";

export { MAX_INPUT_DEPTH, MAX_INPUT_NODES, MAX_INPUT_STRING } from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/mcp-helpers";
export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/kits/apisguru-apis-soundcloud.com-1.0.0-openapi/mcp-helpers";

const SERVER_NAME = "apisguru-apis-soundcloud.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

/** One prepared request derived from a flat tool input. */
interface Prepared {
  readonly path: string;
  readonly query: Record<string, QueryValue>;
  readonly body?: BodyInit;
  readonly contentType?: string;
}

/** Splits a flat tool input into path parameters, query parameters and a body. */
function prepare(path: string, operationId: string, input: Record<string, unknown>): Prepared {
  const names = new Set(pathNames(path));
  const pathParams: Record<string, string | number> = {};
  const rest: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (names.has(key)) {
      pathParams[key] = value as string | number;
    } else {
      rest[key] = value;
    }
  }
  const target = fill(path, pathParams);
  const kind: BodyKind | undefined = BODY_KIND[operationId];
  if (kind === "form" || (kind === "json" && rest.form !== undefined)) {
    const fields = (rest.form ?? rest.payload ?? rest) as TrackUploadPayload;
    return { path: target, query: {}, body: formDataOf(fields) };
  }
  if (kind === "json") {
    const json = rest.payload !== undefined ? rest.payload : rest;
    return { path: target, query: {}, body: JSON.stringify(json), contentType: "application/json" };
  }
  if (kind === "urlencoded") {
    const form = new URLSearchParams();
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined) form.set(key, String(value));
    }
    return { path: target, query: {}, body: form, contentType: "application/x-www-form-urlencoded" };
  }
  return { path: target, query: rest as Record<string, QueryValue> };
}

/** One MCP tool of the catalogue, bound to a client. */
function buildTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const inputSchema = schemaFor(method, path, operationId);
  return {
    name: toolName(operationId),
    description: `${method} ${path} - ${humanize(operationId)}.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: (input: unknown): Promise<McpToolResult> =>
      run(inputSchema, input, (parsed) => {
        const prepared = prepare(path, operationId, parsed as Record<string, unknown>);
        return client.request<unknown>(method, prepared.path, prepared.query, {}, prepared.body, prepared.contentType);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((row) => buildTool(client, row.method, row.path, row.operationId));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
