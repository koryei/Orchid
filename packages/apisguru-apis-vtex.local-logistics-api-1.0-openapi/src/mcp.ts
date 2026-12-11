/**
 * Semantic MCP server for the VTEX Logistics API.
 *
 * Every OpenAPI operation becomes an MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client. Schemas
 * are derived from the endpoint table (path parameters, query parameters and
 * request bodies), so parity with the SDK is structural rather than manual.
 */
import { z } from "zod";
import type { CallOptions, LogisticsClient, PathParams, QueryParams, RequestOptions } from "./client";
import { LogisticsClient as LogisticsClientImpl, SDK_ENDPOINTS, pathParams } from "./client";
import { assertBoundedPayload, assertSafePathSegment } from "./security";
import { QUERIES, REFINEMENTS, TOOL_DESCRIPTIONS } from "./mcp-routes";

function isSafeId(value: string): boolean {
  try {
    assertSafePathSegment(value);
    return true;
  } catch {
    return false;
  }
}

const UNSAFE_ID = { message: "Unsafe identifier" };

const boundedJson: z.ZodType<unknown> = z
  .union([z.string(), z.number(), z.boolean(), z.null(), z.array(z.unknown()), z.record(z.string(), z.unknown())])
  .superRefine((value, ctx) => {
    try {
      assertBoundedPayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe payload",
      });
    }
  });

/** A traversal-safe identifier used in a path segment. */
const id = z.string().min(1).max(512).refine(isSafeId, UNSAFE_ID);

/** A free-form query string value. */
const queryString = z.string().max(512);

/** Path parameter schema of one parameter name. */
function paramSchema(name: string): z.ZodType<string> {
  if (name === "cep") return z.string().min(3).max(16).refine(isSafeId, UNSAFE_ID);
  return id;
}

/** Strict argument object built from path and query parameter names. */
function shape(
  pathNames: readonly string[],
  queryNames: readonly string[],
): z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown> {
  const fields: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames) fields[name] = paramSchema(name);
  for (const name of queryNames) fields[name] = queryString;
  return z.object(fields).strict();
}

/** Live schemas, keyed by operationId, built once from the endpoint table. */
const SCHEMAS = new Map<string, z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown>>();

function schemaFor(
  operationId: string,
  template: string,
): z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown> {
  const cached = SCHEMAS.get(operationId);
  if (cached !== undefined) return cached;
  const names = pathParams(template);
  const query = QUERIES[operationId] ?? [];
  const refinement = REFINEMENTS[operationId];
  let schema: z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown>;
  if (refinement === undefined) {
    schema = shape(names, query);
  } else {
    schema = shape([...names, "body"], query).superRefine((value, ctx) => {
      const issue = refinement(value.body);
      if (issue !== undefined) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["body"], message: issue });
      }
    });
  }
  SCHEMAS.set(operationId, schema);
  return schema;
}

/** A single MCP tool definition. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  /** HTTP method of the underlying OpenAPI operation. */
  readonly method: string;
  /** Path template of the underlying OpenAPI operation. */
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<unknown, z.ZodTypeDef, unknown>;
  /** Executes the tool against a configured SDK client. */
  readonly handler: (client: LogisticsClient, args: unknown, options?: RequestOptions) => Promise<unknown>;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function buildTool(index: number): McpTool {
  const endpoint = SDK_ENDPOINTS[index];
  if (endpoint === undefined) throw new Error(`Unknown operation index: ${index}`);
  const { method, path, operationId } = endpoint;
  const schema = schemaFor(operationId, path);
  const hasBody = REFINEMENTS[operationId] !== undefined;
  return {
    name: toolName(operationId),
    description: TOOL_DESCRIPTIONS[operationId] ?? `${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (client, args, options) => {
      const input = schema.parse(args);
      const pathValues: PathParams = {};
      const query: QueryParams = {};
      for (const name of pathParams(path)) {
        pathValues[name] = String(input[name]);
      }
      for (const name of QUERIES[operationId] ?? []) {
        const value = input[name];
        if (typeof value === "string") query[name] = value;
      }
      const call: CallOptions = { ...options, path: pathValues, query };
      if (hasBody) call.body = input.body;
      const result = await client.request<unknown>(endpoint, call);
      return result === undefined ? { ok: true } : result;
    },
  };
}

/** Manifest of every MCP tool exposed by this server. */
export const MCP_TOOLS: readonly McpTool[] = SDK_ENDPOINTS.map((_endpoint, index) => buildTool(index));

/** Look up a tool by its MCP name. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Validate tool arguments and run the matching handler. */
export async function callTool(
  client: LogisticsClient,
  name: string,
  args: unknown,
  options?: RequestOptions,
): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(client, args, options);
}

/** A minimal MCP server facade bound to one SDK client. */
export interface McpServer {
  readonly tools: readonly McpTool[];
  callTool(name: string, args: unknown): Promise<unknown>;
}

/** Create an MCP server bound to the given client (or a default one). */
export function createMcpServer(client: LogisticsClient = new LogisticsClientImpl()): McpServer {
  return {
    tools: MCP_TOOLS,
    callTool: (name, args) => callTool(client, name, args),
  };
}
