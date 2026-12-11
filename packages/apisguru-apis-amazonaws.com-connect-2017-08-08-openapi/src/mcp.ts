/**
 * Semantic MCP server for Amazon Connect (2017-08-08).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ConnectClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type JsonObject,
  type OperationInput,
} from "./client";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ConnectClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ConnectClient) => Promise<unknown>;
}

let sharedClient: ConnectClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ConnectClient {
  if (sharedClient === null) {
    sharedClient = new ConnectClient();
  }
  return sharedClient;
}

/** Path-template parameter names, e.g. `["InstanceId", "QueueId"]`. */
export function pathParamNames(endpoint: EndpointSpec): string[] {
  const withoutFragment = endpoint.path.split("#")[0] ?? "";
  const names: string[] = [];
  for (const match of withoutFragment.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Query-selector parameter names encoded in the path fragment. */
export function queryParamNames(endpoint: EndpointSpec): string[] {
  const hashAt = endpoint.path.indexOf("#");
  if (hashAt < 0) {
    return [];
  }
  return endpoint.path
    .slice(hashAt + 1)
    .split("&")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function buildInputSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(endpoint)) {
    shape[name] = z.string().min(1);
  }
  for (const name of queryParamNames(endpoint)) {
    shape[name] = z.union([z.string(), z.number()]).optional();
  }
  shape["body"] = z.record(z.unknown()).optional();
  return z
    .object(shape)
    .strict()
    .describe(`${endpoint.operationId} request (${endpoint.method} ${endpoint.path}).`);
}

function buildHandler(
  endpoint: EndpointSpec
): (input: unknown, client?: ConnectClient) => Promise<unknown> {
  const pathKeys = pathParamNames(endpoint);
  const queryKeys = queryParamNames(endpoint);
  return (input: unknown, client?: ConnectClient): Promise<unknown> => {
    const parsed = input as JsonObject;
    const path: Record<string, string> = {};
    for (const key of pathKeys) {
      path[key] = String(parsed[key]);
    }
    const query: Record<string, string | number | boolean | undefined> = {};
    for (const key of queryKeys) {
      const value = parsed[key];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
    const body = parsed["body"];
    const request: OperationInput = { path, query };
    if (body !== undefined) {
      request.body = body as JsonObject;
    }
    return (client ?? getSharedClient()).call(endpoint.operationId, request);
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => ({
  name: endpoint.operationId,
  description: `Calls Amazon Connect ${endpoint.operationId} (${endpoint.method} ${endpoint.path}).`,
  method: endpoint.method,
  path: endpoint.path,
  inputSchema: buildInputSchema(endpoint),
  handler: buildHandler(endpoint),
}));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ConnectClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(tool.inputSchema.parse(input), client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
