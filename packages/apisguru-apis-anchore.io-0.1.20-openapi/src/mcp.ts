/**
 * Semantic MCP server for the Anchore Engine API.
 *
 * The tool catalogue is built from the same {@link ROUTES} table as the SDK, so
 * a tool exists for every operation by construction. Each tool's strict Zod
 * input schema is derived from its row (path parameters, an optional query
 * record, an optional body) instead of being typed out by hand.
 */
import type { z } from "zod";
import { OrchidClient } from "./client";
import { ROUTES } from "./endpoints";
import { parseRoute } from "./routes";
import { querySchema } from "./query";
import {
  buildOperationSchema,
  makeServer,
  makeTool,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-anchore.io-0.1.20-openapi/mcp";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/kits/apisguru-apis-anchore.io-0.1.20-openapi/mcp";

const SERVER_NAME = "apisguru-apis-anchore.io-0.1.20-openapi";
const SERVER_VERSION = "0.1.20";

/** Build the tool catalogue bound to one SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((row) => {
    const spec = parseRoute(row);
    const schema: z.ZodTypeAny = buildOperationSchema(spec.method, spec.path, spec.operationId, querySchema);
    return makeTool(client, spec, spec.operationId, schema);
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return makeServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions } from "./types";
