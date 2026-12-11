import { z } from "zod";
import { ApiError, OrchidClient, redactSecrets } from "./client";
import { META } from "./api";
import { ROWS, type Row } from "./endpoints";
import type { QueryValue } from "./types";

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

/** Semantic MCP server exposing every operation of the Azure Peering API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-peering-2020-01-01-preview-swagger";
const SERVER_VERSION = "2020-01-01-preview";

/** Hard ceilings that keep hostile tool input from exhausting the process. */
const MAX_INPUT_DEPTH = 16;
const MAX_INPUT_NODES = 5000;
const MAX_INPUT_STRING = 4096;
const MAX_INPUT_ARRAY = 512;
const MAX_INPUT_KEYS = 256;
const MAX_ERROR_TEXT = 512;
const MAX_NAME = 128;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

function pathParam(name: string): z.ZodTypeAny {
  if (name === "subscriptionId") {
    return z
      .string()
      .min(1)
      .max(MAX_NAME)
      .optional()
      .describe("Azure subscription id (defaults to the client one)");
  }
  return z.string().min(1).max(MAX_NAME).describe(`The ${name} path parameter`);
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, MAX_ERROR_TEXT);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Iteratively (never recursively) bound the shape of hostile tool input so
 * deeply nested or oversized payloads are rejected before Zod ever walks them.
 */
function inspectInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input rejected: too many values";
    }
    if (frame.depth > MAX_INPUT_DEPTH) {
      return "Input rejected: nesting too deep";
    }
    const value = frame.value;
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        return "Input rejected: string too long";
      }
      continue;
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length > MAX_INPUT_ARRAY) {
        return "Input rejected: array too long";
      }
      for (const entry of value) {
        stack.push({ value: entry, depth: frame.depth + 1 });
      }
      continue;
    }
    const record: Record<string, unknown> = value as Record<string, unknown>;
    const keys = Object.keys(record);
    if (keys.length > MAX_INPUT_KEYS) {
      return "Input rejected: object has too many keys";
    }
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key)) {
        return "Input rejected: illegal key";
      }
      stack.push({ value: record[key], depth: frame.depth + 1 });
    }
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const problem = inspectInput(input);
  if (problem !== null) {
    return errorResult(new Error(problem));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(asRecord(parsed.data)));
  } catch (error) {
    return errorResult(error);
  }
}

/**
 * MCP tool name derived from the operation id: `PeerAsns_CreateOrUpdate`
 * becomes `peer_asns_create_or_update` (the ARM namespace is split too).
 */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

/** Build one MCP tool from an endpoint row plus its `META` extras. */
function buildTool(client: OrchidClient, row: Row): McpTool {
  const [method, path, operationId] = row;
  const names = [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
  const meta = META[operationId] ?? {};
  const query = meta.query ?? [];
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = pathParam(name);
  }
  for (const [field, , schema] of query) {
    shape[field] = schema;
  }
  if (meta.body) {
    shape.body = meta.body;
  }
  const schema = z.object(shape).strict();
  return {
    name: toolName(operationId),
    description: `${operationId.replace(/_/g, " ")} operation of the Azure Peering API.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: (input: unknown): Promise<McpToolResult> =>
      run(schema, input, async (parsed) => {
        const pathParams: Record<string, string | number | boolean | undefined> = {};
        for (const name of names) {
          const value = parsed[name];
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            pathParams[name] = value;
          }
        }
        const queryParams: Record<string, QueryValue> = {};
        for (const [field, key] of query) {
          const value = parsed[field];
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            queryParams[key] = value;
          }
        }
        return client.call(operationId, { path: pathParams, query: queryParams, body: parsed.body });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map((row) => buildTool(client, row));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
