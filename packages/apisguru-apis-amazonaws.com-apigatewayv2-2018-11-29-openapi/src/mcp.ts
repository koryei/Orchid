/**
 * Semantic MCP server for the Amazon API Gateway V2 API (2018-11-29).
 *
 * Every OpenAPI operation becomes exactly one MCP tool: the tool list is
 * derived from the shared endpoint table, each tool's Zod schema is generated
 * from the row's path parameters (plus the declared query fields), and each
 * handler dispatches the matching SDK operation. Hostile input is rejected
 * before it reaches the network.
 */
import { z } from "zod";
import {
  ENDPOINTS,
  pathParamNames,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/endpoints";
import {
  POLLUTING_KEYS,
  assertSafeHeaders,
  sanitizeJson,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/hardened";
import type { QueryValue } from "@factory/core/kits/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/urls";
import type {
  CallArgs,
  EndpointSpec,
  JsonObject,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-apigatewayv2-2018-11-29-openapi/transport";
import { ApiGatewayV2Client, sendOperation } from "./client";

/** Deepest MCP input document accepted. */
export const MAX_INPUT_DEPTH = 16;

/** Longest identifier accepted for a path parameter. */
const MAX_ID_LENGTH = 200;

/** Longest ARN accepted for the tags path parameter. */
const MAX_ARN_LENGTH = 2048;

/** Path parameter that carries an Amazon Resource Name. */
const ARN_PARAM = "resource-arn";

/** Pagination fields every read operation accepts. */
const PAGE_FIELDS: readonly string[] = ["maxResults", "nextToken"];

/** Query fields per operation id, beyond pagination. */
const QUERY_FIELDS: Readonly<Record<string, readonly string[]>> = {
  ImportApi: ["basepath", "failOnWarnings"],
  ReimportApi: ["basepath", "failOnWarnings"],
  ExportApi: ["outputType", "exportVersion", "includeExtensions", "stageName"],
  UntagResource: ["tagKeys"],
};

/** Query fields that are booleans rather than strings. */
const BOOLEAN_FIELDS: readonly string[] = ["includeExtensions", "failOnWarnings"];

/** Methods that carry a JSON request body. */
const BODY_METHODS: readonly string[] = ["POST", "PUT", "PATCH"];

const hasPollutingKey = (value: unknown, depth: number, maxDepth: number): boolean => {
  if (depth > maxDepth) {
    return true;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasPollutingKey(item, depth + 1, maxDepth));
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  return Object.entries(value as Record<string, unknown>).some(
    ([key, item]) => POLLUTING_KEYS.includes(key) || hasPollutingKey(item, depth + 1, maxDepth)
  );
};

/** Refuses prototype-polluting keys and pathologically deep input documents. */
export const safeInput = z.unknown().superRefine((value, ctx) => {
  if (hasPollutingKey(value, 0, MAX_INPUT_DEPTH)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Input rejected: unsafe key or excessive nesting",
    });
  }
});

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ApiGatewayV2Client;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ApiGatewayV2Client) => Promise<unknown>;
}

let sharedClient: ApiGatewayV2Client | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ApiGatewayV2Client {
  if (sharedClient === null) {
    sharedClient = new ApiGatewayV2Client();
  }
  return sharedClient;
}

/** Query field names accepted by `endpoint`. */
function queryFields(endpoint: EndpointSpec): readonly string[] {
  const explicit = QUERY_FIELDS[endpoint.operationId];
  if (explicit !== undefined) {
    return explicit;
  }
  return endpoint.operationId.startsWith("Get") ? PAGE_FIELDS : [];
}

/** Builds the strict Zod schema of one operation from its endpoint row. */
function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(endpoint.path)) {
    const max = name === ARN_PARAM ? MAX_ARN_LENGTH : MAX_ID_LENGTH;
    shape[name] = z.string().min(1).max(max).describe(`Path parameter ${name}.`);
  }
  for (const name of queryFields(endpoint)) {
    if (name === "tagKeys") {
      shape[name] = z.array(z.string().min(1)).min(1).describe("The Tag keys to delete.");
    } else if (BOOLEAN_FIELDS.includes(name)) {
      shape[name] = z.boolean().optional().describe(`Query parameter ${name}.`);
    } else {
      shape[name] = z.string().max(2000).optional().describe(`Query parameter ${name}.`);
    }
  }
  if (BODY_METHODS.includes(endpoint.method)) {
    shape["body"] = z.record(z.unknown()).describe("JSON request body of the operation.");
  }
  return z.object(shape);
}

/** Collects path parameters, query parameters and body from validated input. */
function toCallArgs(endpoint: EndpointSpec, input: Record<string, unknown>): CallArgs {
  const p: Record<string, string> = {};
  for (const name of pathParamNames(endpoint.path)) {
    p[name] = String(input[name]);
  }
  const q: Record<string, QueryValue> = {};
  for (const name of queryFields(endpoint)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "boolean" || Array.isArray(value)) {
      q[name] = value as QueryValue;
    }
  }
  return { p, q, b: input["body"] };
}

function toolFor(endpoint: EndpointSpec, index: number): McpTool {
  const schema = schemaFor(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema: schema,
    handler: (input: unknown, client?: ApiGatewayV2Client): Promise<unknown> => {
      const guard = safeInput.safeParse(input);
      if (!guard.success) {
        return Promise.reject(new Error("Input rejected: unsafe key or excessive nesting"));
      }
      const parsed = schema.parse(input) as Record<string, unknown>;
      const active = client ?? getSharedClient();
      return sendOperation<unknown>(active, index, toCallArgs(endpoint, parsed));
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ENDPOINTS.map((endpoint, index) => toolFor(endpoint, index));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ApiGatewayV2Client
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

/** Returns `value` with polluting keys dropped, for callers building tool input. */
export function scrubToolInput(value: unknown): unknown {
  return sanitizeJson(value);
}

/** Validates caller-supplied transport headers before they reach the SDK. */
export function assertToolHeaders(headers: Record<string, string>): void {
  assertSafeHeaders(headers);
}
