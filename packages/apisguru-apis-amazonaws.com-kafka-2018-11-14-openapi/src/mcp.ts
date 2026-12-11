/**
 * Semantic MCP server for Amazon Managed Streaming for Apache Kafka
 * (2018-11-14).
 *
 * Every OpenAPI operation is exposed as one MCP tool. The tool table is
 * derived from {@link SDK_ENDPOINTS}: each tool's Zod input schema is built
 * from the path parameters of its route, so the whole surface stays in sync
 * without a hand-written schema per endpoint.
 */
import { z } from "zod";
import { KafkaClient, SDK_ENDPOINTS, type JsonObject } from "./client";

const arnSchema = (what: string): z.ZodString =>
  z.string().min(1).max(2048).describe(`Amazon Resource Name (ARN) of the ${what}.`);

const ARN_KINDS: Record<string, string> = {
  clusterArn: "MSK cluster",
  resourceArn: "tagged resource",
  arn: "MSK resource",
  clusterOperationArn: "cluster operation",
};

const pageShape = {
  maxResults: z
    .number()
    .int()
    .min(1)
    .max(100)
    .optional()
    .describe("Maximum number of results to return in the response."),
  nextToken: z
    .string()
    .optional()
    .describe("Pagination token returned by a truncated previous call."),
};

const bodySchema = z
  .record(z.string(), z.unknown())
  .describe("Request body forwarded to the API unchanged.");

/** Path parameter names of a route template, in wire order. */
function pathKeys(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** Zod schema of one path parameter, derived from its name. */
function pathSchema(key: string): z.ZodTypeAny {
  const kind = ARN_KINDS[key];
  if (kind !== undefined) {
    return arnSchema(kind);
  }
  if (key === "revision") {
    return z.number().int().min(0).describe("Revision number of the configuration.");
  }
  return z.string().min(1).describe(`Value of the ${key} path parameter.`);
}

/** Human readable tool description derived from the operation id. */
function describeTool(operationId: string, method: string, path: string): string {
  const words = operationId.replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `${words} (${method} ${path}) on the Amazon MSK API.`;
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: KafkaClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: KafkaClient) => Promise<unknown>;
}

let sharedClient: KafkaClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): KafkaClient {
  if (sharedClient === null) {
    sharedClient = new KafkaClient();
  }
  return sharedClient;
}

/** Query-string fields that may accompany a GET or DELETE operation. */
const QUERY_KEYS = [
  "maxResults",
  "nextToken",
  "MaxResults",
  "NextToken",
  "clusterNameFilter",
  "clusterTypeFilter",
  "clusterArn",
  "currentVersion",
];

/** Positional arguments of a generated client method for one validated input. */
function callArgs(
  keys: string[],
  method: string,
  path: string,
  input: Record<string, unknown>
): unknown[] {
  const args: unknown[] = [];
  for (const key of keys) {
    const value = input[key];
    if (value !== undefined) {
      args.push(value);
    }
  }
  const hashAt = path.indexOf("#");
  if (hashAt >= 0) {
    const fragment = path.slice(hashAt + 1);
    const value = input[fragment];
    if (Array.isArray(value) || typeof value === "string") {
      args.push(value);
    }
    return args;
  }
  if (method === "GET" || method === "DELETE") {
    const query: Record<string, unknown> = {};
    for (const key of QUERY_KEYS) {
      if (input[key] !== undefined && !keys.includes(key)) {
        query[key] = input[key];
      }
    }
    args.push(query);
  } else if (input["body"] !== undefined) {
    args.push(input["body"]);
  }
  return args;
}

/** Builds the Zod input shape of one operation from its route. */
function inputShape(method: string, path: string): Record<string, z.ZodTypeAny> {
  const keys = pathKeys(path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of keys) {
    shape[key] = pathSchema(key);
  }
  const hashAt = path.indexOf("#");
  if (hashAt >= 0) {
    const fragment = path.slice(hashAt + 1);
    shape[fragment] = z
      .union([z.array(z.string().min(1)).min(1), z.string().min(1)])
      .describe(`Values of the ${fragment} query parameter.`);
    return shape;
  }
  if (method === "GET") {
    Object.assign(shape, pageShape);
    if (path === "/v1/clusters" || path === "/api/v2/clusters") {
      shape["clusterNameFilter"] = z
        .string()
        .optional()
        .describe("Prefix of the cluster names to list.");
    }
    if (path === "/api/v2/clusters") {
      shape["clusterTypeFilter"] = z
        .enum(["PROVISIONED", "SERVERLESS"])
        .optional()
        .describe("Only list clusters of this type.");
    }
    if (path === "/v1/compatible-kafka-versions") {
      shape["clusterArn"] = arnSchema("MSK cluster").optional();
    }
    return shape;
  }
  if (method === "DELETE" && path === "/v1/clusters/{clusterArn}") {
    shape["currentVersion"] = z.string().min(1).optional().describe("Current version of the cluster.");
  } else {
    shape["body"] = bodySchema;
  }
  return shape;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map((endpoint) => {
  const keys = pathKeys(endpoint.path);
  const inputSchema = z.object(inputShape(endpoint.method, endpoint.path));
  const methodName = endpoint.operationId.charAt(0).toLowerCase() + endpoint.operationId.slice(1);
  return {
    name: endpoint.operationId,
    description: describeTool(endpoint.operationId, endpoint.method, endpoint.path),
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: KafkaClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const active = client ?? getSharedClient();
      const invoke = (active as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>)[
        methodName
      ];
      if (invoke === undefined) {
        throw new Error(`Unknown MCP operation: ${endpoint.operationId}`);
      }
      return invoke.apply(active, callArgs(keys, endpoint.method, endpoint.path, parsed));
    },
  };
});

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: KafkaClient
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
