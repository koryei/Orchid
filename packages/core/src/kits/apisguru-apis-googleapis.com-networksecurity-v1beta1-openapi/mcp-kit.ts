/**
 * Shared MCP plumbing for the Network Security server: tool/result types, the
 * operation lookup and the binder that turns a schema plus an executor into a
 * callable MCP tool.
 */

import { z } from "zod";
import { ApiError, redactSecrets } from "./engine";
import { SDK_ENDPOINTS, type EndpointSpec } from "./routes";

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

/** Semantic MCP server exposing every operation of the Network Security API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

export const SERVER_NAME = "apisguru-apis-googleapis.com-networksecurity-v1beta1-openapi";
export const SERVER_VERSION = "0.0.1";

const ENDPOINT_INDEX: ReadonlyMap<string, EndpointSpec> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Look up the OpenAPI operation metadata for an operation id. */
export function endpointOf(operationId: string): EndpointSpec {
  const found = ENDPOINT_INDEX.get(operationId);
  if (!found) {
    throw new Error(`Unknown operationId: ${operationId}`);
  }
  return found;
}

/** Wrap a successful value as a text content result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

/**
 * Convert a failure into a tool error result.
 *
 * Credentials are redacted and validation details are reduced to field paths,
 * so neither a rejected token nor a hostile input value is echoed back.
 */
export function errorResult(error: unknown): McpToolResult {
  let message: string;
  if (error instanceof z.ZodError) {
    const fields = error.issues
      .slice(0, 5)
      .map((issue) => (issue.path.length > 0 ? issue.path.join(".") : "input"))
      .join(", ");
    message = `Invalid input for: ${fields}`;
  } else if (error instanceof ApiError) {
    message = `${error.status}: ${redactSecrets(error.message)}`;
  } else if (error instanceof Error) {
    message = redactSecrets(error.message);
  } else {
    message = "Unknown error";
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Minimal SDK surface an MCP executor needs. */
export interface ToolTarget {
  readonly name: string;
}

/**
 * Bind an operation to a strict Zod schema and an executable SDK call.
 * Validation failures and transport failures are returned as MCP error results.
 */
export function bind<Target, S extends z.ZodTypeAny>(
  target: Target,
  name: string,
  operationId: string,
  schema: S,
  execute: (target: Target, input: z.infer<S>) => Promise<unknown>
): McpTool<S> {
  const endpoint = endpointOf(operationId);
  return {
    name,
    description: `${endpoint.operationId} (${endpoint.method} ${endpoint.path})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await execute(target, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}
