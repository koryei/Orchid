/**
 * Semantic MCP server for the GoDaddy Certificates API.
 *
 * The tool catalogue is generated from the route table in `@factory/core`, so
 * every OpenAPI operation is exposed exactly once with a strict Zod schema.
 */
import { CertificatesClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
  emptySchema,
} from "@factory/core/kits/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/mcp-tools";

export type {
  McpServer,
  McpTextContent,
  McpTool,
  McpToolDescriptor,
  McpToolResult,
} from "@factory/core/kits/apisguru-apis-ote-godaddy.com-certificates-1.0.0-openapi/mcp-types";

export { createMcpServer, createMcpTools, emptySchema };

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new CertificatesClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new CertificatesClient());
