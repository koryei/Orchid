/**
 * Generic MCP tool construction for the Azure Data Factory server: a tool is
 * one manifest row plus a description, and its strict Zod schema is derived
 * from the row's path template and the operation's query parameters.
 */
import { z } from "zod";
import { EXTRA_QUERY, pathParamNames } from "./dispatch";
import { BODY_OPERATIONS, ENDPOINT_BY_ID } from "./endpoints";
import { ApiError } from "./transport";
import type { EndpointSpec } from "./types";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** The subset of the SDK client a tool handler needs. */
export interface McpToolClient {
  call<T>(operationId: string, params?: object, body?: unknown, options?: { signal?: AbortSignal }): Promise<T>;
}

/** Documentation of the shared parameters, keyed by name. */
export interface ToolDocs {
  readonly params: Readonly<Record<string, string>>;
  readonly queries: Readonly<Record<string, string>>;
}

/** snake_case tool name derived from an operation id. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function buildSchema(spec: EndpointSpec, docs: ToolDocs): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(spec.path)) {
    shape[name] = z.string().min(1).describe(docs.params[name] ?? `Path parameter ${name}.`);
  }
  shape["apiVersion"] = z
    .string()
    .min(1)
    .optional()
    .describe("Client API version query parameter, e.g. 2017-09-01-preview");
  for (const name of EXTRA_QUERY[spec.operationId] ?? []) {
    shape[name] = z.string().min(1).describe(docs.queries[name] ?? `Query parameter ${name}.`);
  }
  if (BODY_OPERATIONS.has(spec.operationId)) {
    shape["body"] = z
      .custom<Record<string, unknown>>(
        (value) => typeof value === "object" && value !== null && !Array.isArray(value),
        { message: "body must be a JSON object" }
      )
      .describe("Request body payload of the operation.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Build one MCP tool from an operation id, description and bound client. */
export function makeTool(operationId: string, description: string, client: McpToolClient, docs: ToolDocs): McpTool {
  const spec = ENDPOINT_BY_ID.get(operationId);
  if (spec === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  const schema = buildSchema(spec, docs);
  return {
    name: toolName(operationId),
    description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data: Record<string, unknown> = parsed.data;
      try {
        return textResult(await client.call(operationId, data, data["body"]));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build every tool of a `[operationId, description]` catalogue. */
export function createTools(
  rows: readonly (readonly [operationId: string, description: string])[],
  client: McpToolClient,
  docs: ToolDocs
): readonly McpTool[] {
  return rows.map(([operationId, description]) => makeTool(operationId, description, client, docs));
}
