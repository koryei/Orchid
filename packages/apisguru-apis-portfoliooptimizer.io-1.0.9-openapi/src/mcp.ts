/**
 * Semantic MCP server for the Portfolio Optimizer Web API.
 *
 * Every operation of the OpenAPI specification is exposed as an MCP tool with
 * a strict Zod input schema and an executable handler wired to the SDK client.
 */

import { z } from "zod";
import {
  ApiError,
  SDK_HTTP_METHOD,
  createClient,
  type ClientOptions,
  type RequestOptions,
} from "./client.js";
import { ENDPOINTS, type EndpointDefinition } from "./endpoints.js";

/**
 * JSON request body of a Portfolio Optimizer endpoint. Values are validated
 * structurally and forwarded verbatim to the API, which owns the per-endpoint
 * business rules.
 */
export const RequestBodySchema = z.record(z.string(), z.unknown());

/** Headers forwarded with a single tool invocation. */
export const RequestHeadersSchema = z.record(z.string(), z.string());

/** Input accepted by every MCP tool. */
export const McpToolInputSchema = z
  .object({
    body: RequestBodySchema.describe("JSON request body sent to the endpoint"),
    headers: RequestHeadersSchema.optional().describe("Additional HTTP headers for this call"),
  })
  .strict();

export type McpToolInput = z.infer<typeof McpToolInputSchema>;

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly title: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: McpToolInput) => Promise<unknown>;
}

/** Converts an endpoint path into a stable MCP tool name. */
export function toToolName(path: string): string {
  return path
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.replace(/-/g, "_"))
    .join("_");
}

function describeEndpoint(endpoint: EndpointDefinition): string {
  return [
    `${endpoint.summary} (${endpoint.method} ${endpoint.path}).`,
    "Send the endpoint specific parameters in `body`;",
    "the response is the JSON document returned by the Portfolio Optimizer API.",
  ].join(" ");
}

/** Invokes an endpoint, validating the tool input first. */
export async function invokeEndpoint(
  endpoint: EndpointDefinition,
  input: unknown,
  options: ClientOptions = {},
): Promise<unknown> {
  const parsed = McpToolInputSchema.parse(input);
  const client = createClient(options);
  const requestOptions: RequestOptions = parsed.headers ? { headers: parsed.headers } : {};
  return client.request(endpoint.method, endpoint.path, parsed.body, requestOptions);
}

/** Builds the MCP tool bound to one endpoint definition. */
export function createTool(endpoint: EndpointDefinition, options: ClientOptions = {}): McpTool {
  return {
    name: toToolName(endpoint.path),
    title: endpoint.summary,
    description: describeEndpoint(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: McpToolInputSchema,
    handler: (input: McpToolInput): Promise<unknown> => invokeEndpoint(endpoint, input, options),
  };
}

/** Every MCP tool, one per OpenAPI operation. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINTS.map((endpoint) => createTool(endpoint));

const ENDPOINT_BY_PATH: ReadonlyMap<string, EndpointDefinition> = new Map(
  ENDPOINTS.map((endpoint) => [endpoint.path, endpoint]),
);

const TOOL_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

const TOOL_BY_OPERATION_ID: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.operationId, tool]),
);

/** Looks a tool up by its MCP name, e.g. `assets_volatility`. */
export function findTool(name: string): McpTool | undefined {
  return TOOL_BY_NAME.get(name);
}

/** Looks a tool up by its OpenAPI operation id. */
export function findToolByOperationId(operationId: string): McpTool | undefined {
  return TOOL_BY_OPERATION_ID.get(operationId);
}

/** Validates the input and invokes the named tool. */
export async function runTool(
  name: string,
  input: unknown,
  options: ClientOptions = {},
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  const endpoint = ENDPOINT_BY_PATH.get(tool.path);
  if (!endpoint) throw new Error(`Unknown endpoint for MCP tool: ${name}`);
  return invokeEndpoint(endpoint, input, options);
}

/** Minimal description of the server capabilities. */
export interface McpServerInfo {
  readonly name: string;
  readonly version: string;
  readonly transport: string;
  readonly method: string;
  readonly toolCount: number;
}

export const MCP_SERVER_INFO: McpServerInfo = {
  name: "portfolio-optimizer-mcp",
  version: "1.0.9",
  transport: "stdio",
  method: SDK_HTTP_METHOD,
  toolCount: MCP_TOOLS.length,
};

/** Lists the tools in the shape expected by an MCP `tools/list` response. */
export function listTools(): Array<{
  name: string;
  title: string;
  description: string;
  inputSchema: z.ZodType<McpToolInput>;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

/** Handles an MCP `tools/call` request. */
export async function callTool(
  name: string,
  args: unknown,
  options: ClientOptions = {},
): Promise<{ content: Array<{ type: "text"; text: string }>; isError: boolean }> {
  try {
    const result = await runTool(name, args, options);
    return { content: [{ type: "text", text: JSON.stringify(result) }], isError: false };
  } catch (error) {
    const message =
      error instanceof ApiError
        ? `${error.name} (${error.status}): ${error.message}`
        : error instanceof Error
          ? error.message
          : "unknown error";
    return { content: [{ type: "text", text: message }], isError: true };
  }
}
