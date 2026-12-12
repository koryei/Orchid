/**
 * Semantic MCP runtime for the MGN server.
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the SDK client. Inputs are size-bounded
 * before validation so a hostile payload cannot turn schema validation into a
 * denial of service.
 */
import { z } from "zod";
import { assertBoundedInput, redactSecrets } from "./hardening";
import { MgnHttpClient } from "./transport";
import { OPS, type OperationId, type OperationRow, pathParamNames } from "./endpoints";
import { dispatchOperation } from "./requests";
import { queryOf } from "./schemas";
import type { JsonObject } from "./types";

/** Query fields that belong to the URL instead of the request body. */
const QUERY_FIELDS: readonly string[] = ["maxResults", "nextToken", "tagKeys"];

/** Request body of an operation: the input without path and query fields. */
export function bodyOf(path: string, input: JsonObject): JsonObject {
  const drop = new Set([...pathParamNames(path), ...QUERY_FIELDS]);
  const body: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (!drop.has(key) && value !== undefined) {
      body[key] = value;
    }
  }
  return body;
}

/** Positional method arguments derived from a validated tool input. */
export function argsOf(operationId: OperationId, input: JsonObject): unknown[] {
  const row = OPS[operationId] as OperationRow;
  const template = row[2] ?? "";
  const pathValue = input[pathParamNames(row[1])[0] ?? ""];
  switch (template) {
    case "o":
      return [];
    case "q":
      return [queryOf(input)];
    case "p":
      return [String(pathValue)];
    case "pb":
      return [String(pathValue), bodyOf(row[1], input)];
    case "pq":
      return [String(pathValue), Array.isArray(input.tagKeys) ? input.tagKeys : []];
    default:
      return [bodyOf(row[1], input), queryOf(input)];
  }
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MgnHttpClient) => Promise<unknown>;
}

/** Declarative half of a tool: everything but the derived wire metadata. */
export interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

let sharedClient: MgnHttpClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MgnHttpClient {
  if (sharedClient === null) {
    sharedClient = new MgnHttpClient();
  }
  return sharedClient;
}

/**
 * Validates raw tool input and turns any failure into a message that names the
 * offending field but never echoes the supplied value back.
 */
function parseToolInput<S extends z.ZodTypeAny>(name: string, schema: S, input: unknown): z.output<S> {
  assertBoundedInput(input);
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }
  const issue = result.error.issues[0];
  const path = issue === undefined ? "" : issue.path.join(".");
  const detail = issue === undefined ? "invalid input" : issue.message;
  throw new Error(redactSecrets(`Invalid input for ${name}${path === "" ? "" : ` at ${path}`}: ${detail}`));
}

/** Builds one tool from a declarative spec, deriving method and path. */
export function defineTool(spec: ToolSpec): McpTool {
  const operationId = spec.name as OperationId;
  const row = OPS[operationId] as OperationRow;
  return {
    name: spec.name,
    description: spec.description,
    method: row[0],
    path: row[1],
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: MgnHttpClient): Promise<unknown> => {
      const parsed = parseToolInput(spec.name, spec.inputSchema, input) as unknown as JsonObject;
      return dispatchOperation(client ?? getSharedClient(), operationId, argsOf(operationId, parsed));
    },
  };
}

/** Builds the full tool surface from a list of declarative specs. */
export function buildTools(specs: readonly ToolSpec[]): McpTool[] {
  return specs.map((spec) => defineTool(spec));
}
