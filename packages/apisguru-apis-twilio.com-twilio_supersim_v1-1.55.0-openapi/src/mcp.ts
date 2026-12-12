/**
 * Semantic MCP server for the Twilio Super SIM API.
 *
 * Every OpenAPI operation becomes one tool whose strict Zod schema is
 * generated from the shared endpoint table, so the catalogue and the SDK can
 * never drift apart.
 */
import {
  createMcpServer as buildServer,
  createMcpTools as buildTools,
  type McpServer,
  type McpTool,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/mcp-kit";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/routes";
import { SupersimClient, type ClientOptions } from "./client";

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

type Dispatch = Record<string, (...args: unknown[]) => Promise<unknown>>;

export {
  MAX_INPUT_DEPTH,
  MAX_INPUT_NODES,
  MAX_INPUT_STRING,
  inspectPayload,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/mcp-kit";
export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolListing,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-twilio.com-twilio_supersim_v1-1.55.0-openapi/mcp-kit";

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: SupersimClient): readonly McpTool[] {
  return buildTools(client as unknown as Dispatch, SDK_ENDPOINTS);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: SupersimClient): McpServer {
  return buildServer(SERVER_NAME, SERVER_VERSION, createMcpTools(client));
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new SupersimClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new SupersimClient());

export type { ClientOptions };
