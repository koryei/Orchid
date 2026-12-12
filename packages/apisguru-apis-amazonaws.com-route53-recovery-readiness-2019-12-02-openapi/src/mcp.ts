/**
 * Semantic MCP server for AWS Route 53 Recovery Readiness.
 *
 * One tool per OpenAPI operation, each with a strict Zod input schema
 * generated from the route table and a handler wired to the SDK client.
 */
import { RecoveryReadinessClient } from "./client";
import {
  createMcpServer,
  createMcpTools,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi/mcp-core";

export * from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-recovery-readiness-2019-12-02-openapi/mcp-core";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS = createMcpTools(new RecoveryReadinessClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER = createMcpServer(new RecoveryReadinessClient());
