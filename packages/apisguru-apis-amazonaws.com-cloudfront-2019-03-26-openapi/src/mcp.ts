/**
 * Semantic MCP server for the Amazon CloudFront API (2019-03-26).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are generated from the endpoint table, so the surface cannot drift
 * from the SDK.
 *
 * Hardening: identifiers are charset-restricted (no traversal, no CRLF), query
 * values are printable-ASCII and length bounded, JSON bodies are depth-limited
 * and reject prototype-pollution keys, and handler failures are redacted
 * before they can surface credentials.
 */
import { z } from "zod";
import { getSharedClient, type CloudFrontClient } from "./client";
import { queryPlan } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/dispatch";
import { checkSafeJson, redactSecrets } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/hardening";
import { operationSchema } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/schemas";
import { ENDPOINTS } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/table";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/types";

export { getSharedClient };

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CloudFrontClient) => Promise<unknown>;
}

/** `CreateDistribution2019_03_26` becomes `Create Distribution`. */
function describe(operationId: string): string {
  const head = operationId.replace(/2019_03_26$/, "");
  const words = head
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
  return `${words.trim() || operationId} on Amazon CloudFront (${operationId}).`;
}

/** Builds one tool from a table row. */
function defineTool(method: string, path: string, operationId: string): McpTool {
  const inputSchema = operationSchema(
    method,
    path,
    queryPlan(operationId, path),
    { check: checkSafeJson },
    `${operationId} request payload.`
  );
  return {
    name: operationId,
    description: describe(operationId),
    method,
    path,
    inputSchema,
    handler: async (input: unknown, client?: CloudFrontClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      try {
        return await (client ?? getSharedClient()).call(operationId, parsed);
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`${operationId} failed: ${detail}`));
      }
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ENDPOINTS.map(([method, path, operationId]) =>
  defineTool(method, path, operationId)
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CloudFrontClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
