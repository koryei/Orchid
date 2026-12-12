/**
 * Semantic MCP server of the College Football Data API.
 *
 * The tool catalogue is generated from the shared endpoint table and the
 * per-endpoint parameter vocabulary, so every OpenAPI operation is exposed
 * with a strict Zod input schema and a handler wired to the SDK.
 */
import type { z } from "zod";
import { OrchidClient, type ClientOptions, type QueryParams } from "./client";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/endpoints";
import {
  assembleServer,
  assembleTools,
  type ToolResult,
  type ToolServer,
  type ToolSpec,
} from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/mcp";
import {
  requiredFor,
  specsFor,
} from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/param-specs";

export type {
  ToolResult as McpToolResult,
  ToolTextContent as McpTextContent,
  ToolServer as McpServer,
} from "@factory/core/kits/apisguru-apis-collegefootballdata.com-4.4.12-openapi/mcp";

/** A semantic MCP tool bound to one OpenAPI operation. */
export type McpTool = ToolSpec;

const SERVER_NAME = "apisguru-apis-collegefootballdata.com-4.4.12-openapi";
const SERVER_VERSION = "4.4.12";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return assembleTools(SDK_ENDPOINTS, {
    specs: specsFor,
    required: requiredFor,
    invoke: (path, params) => client.call<unknown>("GET", path, params as QueryParams),
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): ToolServer {
  return assembleServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: ToolServer = createMcpServer(new OrchidClient());

export type { ClientOptions, z };
