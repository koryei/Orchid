/**
 * Semantic MCP (Model Context Protocol) server surface for the Cloud Deploy API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to the SDK. The tool
 * catalogue is derived from the endpoint table: a row contributes its name,
 * method, path and path parameter, while the schema vocabulary in `schemas.ts`
 * contributes the query parameters and the request body of that operation.
 */
import { z } from "zod";
import {
  BODY_KEY,
  buildMcpServer,
  buildMcpTools,
  harden,
  type McpServer,
  type McpTextContent,
  type McpTool,
  type McpToolResult,
  type McpToolSpec,
} from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/mcp-kit";
import { CloudDeployClient } from "@factory/core/kits/apisguru-apis-googleapis.com-clouddeploy-v1-openapi/transport";
import { ENDPOINT_ROWS } from "./endpoints";
import {
  PAGED,
  bodyOf,
  extraQueryOf,
  globalQueryShape,
  pageShape,
  pathSchema,
  summaryOf,
  toolName,
} from "./schemas";

export type { McpServer, McpTextContent, McpTool, McpToolResult };

const SERVER_NAME = "apisguru-apis-googleapis.com-clouddeploy-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Build the strict, hardened Zod schema of one operation from its table row. */
function schemaOf(name: string, param: string, hasBody: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    [param]: pathSchema(param),
    ...globalQueryShape,
  };
  if (PAGED.has(name)) {
    Object.assign(shape, pageShape);
  }
  const extraQuery = extraQueryOf[name];
  if (extraQuery !== undefined) {
    Object.assign(shape, extraQuery);
  }
  const body = bodyOf[name];
  if (hasBody && body !== undefined) {
    shape[BODY_KEY] = body;
  }
  return harden(z.object(shape).strict());
}

/** One MCP tool specification per OpenAPI operation. */
const TOOL_SPECS: readonly McpToolSpec[] = ENDPOINT_ROWS.map(([name, method, path, param, operationId, hasBody]) => ({
  name: toolName(name),
  summary: summaryOf[name] ?? name,
  method,
  path,
  operationId,
  param,
  schema: schemaOf(name, param, hasBody),
  hasBody,
}));

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudDeployClient): readonly McpTool[] {
  return buildMcpTools(client, TOOL_SPECS);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudDeployClient): McpServer {
  return buildMcpServer(client, TOOL_SPECS, SERVER_NAME, SERVER_VERSION);
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudDeployClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudDeployClient());
