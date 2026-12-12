/**
 * Generic MCP tool plumbing for table-driven SDKs.
 *
 * The package supplies one row per operation plus a strict input schema; this
 * module turns those into a tool catalogue whose handlers fan the parsed input
 * out to the matching SDK method and wrap the result in an MCP envelope.
 */
import { z } from "zod";
import type { ToolResult, ToolSpec } from "../../mcp-kit";

export type { ToolResult, ToolSpec } from "../../mcp-kit";

/** One operation of a tool catalogue. */
export interface ToolRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** SDK method invoked by the tool handler. */
  readonly call: string;
  /** Body fields read from the parsed input, in argument order. */
  readonly body?: readonly string[];
}

const PLACEHOLDER = /\{([^}]+)\}/g;

/** Names of the `{placeholders}` of a path template, in order. */
export function pathParamNames(template: string): readonly string[] {
  return [...template.matchAll(PLACEHOLDER)].map((match) => match[1] ?? "");
}

/** Successful tool result carrying the JSON payload as text. */
export function toolTextResult(data: unknown): ToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Failed tool result; the HTTP status prefixes the message when known. */
export function toolErrorResult(error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status =
    typeof error === "object" && error !== null && "status" in error && typeof error.status === "number"
      ? error.status
      : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Marker returned for operations whose response body is empty. */
export function emptyMarker(row: ToolRow): Record<string, boolean> {
  return row.method === "DELETE" ? { deleted: true } : { done: true };
}

/** Arguments forwarded to the SDK method of one row. */
export function rowArguments(row: ToolRow, parsed: Record<string, unknown>): unknown[] {
  const names = pathParamNames(row.path);
  const args: unknown[] = names.filter((name) => name !== "subscriptionId").map((name) => parsed[name]);
  if (row.body !== undefined && row.body.length > 0) {
    args.push(Object.fromEntries(row.body.map((key) => [key, parsed[key]])));
  }
  if (names.includes("subscriptionId")) {
    args.push(parsed["subscriptionId"]);
  }
  return args;
}

/** Executes one row through a client, returning the MCP envelope. */
export async function runRow(
  row: ToolRow,
  schema: z.ZodTypeAny,
  client: object,
  input: unknown
): Promise<ToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return toolErrorResult(parsed.error);
  }
  const target = client as Record<string, (...args: unknown[]) => Promise<unknown>>;
  const method = target[row.call];
  if (typeof method !== "function") {
    return toolErrorResult(new Error(`Unknown SDK method: ${row.call}`));
  }
  try {
    const data = await method.apply(client, rowArguments(row, parsed.data as Record<string, unknown>));
    return toolTextResult(data === undefined ? emptyMarker(row) : data);
  } catch (error) {
    return toolErrorResult(error);
  }
}

/** Builds one MCP tool for a row and its strict input schema. */
export function buildTool(row: ToolRow, schema: z.ZodTypeAny, client: object): ToolSpec {
  return {
    name: row.operationId
      .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
      .toLowerCase(),
    description: `${row.operationId}: ${row.method} ${row.path}`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    operation: row,
    inputSchema: schema,
    handler: (input: unknown) => runRow(row, schema, client, input),
  };
}

/** Builds the strict input schema of a row from its field catalogue. */
export function rowSchema(row: ToolRow, fields: Record<string, z.ZodTypeAny>): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(row.path)) {
    const field = fields[name];
    if (field === undefined) {
      throw new Error(`Missing schema field for path parameter: ${name}`);
    }
    shape[name] = field;
  }
  for (const key of row.body ?? []) {
    const field = fields[key];
    if (field === undefined) {
      throw new Error(`Missing schema field for body field: ${key}`);
    }
    shape[key] = field;
  }
  return z.object(shape).strict();
}
