/**
 * Table-driven MCP tool construction for the Azure Consumption server.
 *
 * A tool is described by one compact row; its strict Zod schema is derived
 * from the row's path template plus the declared query and body fields, so no
 * schema is typed out by hand.
 */
import { z } from "zod";
import { ApiError } from "./transport";
import type { EndpointSpec, Query } from "./transport";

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

/** The subset of an SDK client a tool handler needs. */
export interface McpToolClient {
  request<T>(method: string, pathTemplate: string, options?: { pathParams?: Record<string, string>; query?: Query; body?: unknown }): Promise<T>;
}

/** Path parameter names of a template, in declaration order. */
export function templatePathNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** snake_case tool name derived from an operation id. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

/** Description and extra schema fields of one tool. */
export interface ToolRow {
  readonly operationId: string;
  readonly description: string;
  readonly query?: readonly string[];
  readonly requiredQuery?: readonly string[];
  readonly body?: boolean;
}

/** Parameter documentation shared by every tool schema. */
export interface ToolDocs {
  readonly params: Readonly<Record<string, string>>;
  readonly queries: Readonly<Record<string, string>>;
}

function buildSchema(def: ToolRow, path: string, docs: ToolDocs): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of templatePathNames(path)) {
    shape[name] = z.string().min(1).describe(docs.params[name] ?? `Path parameter ${name}.`);
  }
  const required = new Set(def.requiredQuery ?? []);
  for (const name of def.query ?? []) {
    const description = docs.queries[name] ?? `Query parameter ${name}.`;
    if (name === "grain") {
      shape[name] = z.enum(["daily", "monthly"]).describe(description);
    } else if (name === "$top") {
      shape[name] = z.number().int().min(1).max(1000).describe(description);
    } else {
      shape[name] = z.string().min(1).describe(description);
    }
    if (!required.has(name)) {
      shape[name] = (shape[name] as z.ZodTypeAny).optional();
    }
  }
  if (def.body === true) {
    shape.body = z
      .record(z.unknown())
      .describe("Request body payload, e.g. a Budget resource with amount, category, timeGrain and timePeriod.");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool from a row, its endpoint and a bound client. */
export function makeTool(
  def: ToolRow,
  spec: EndpointSpec,
  client: McpToolClient,
  docs: ToolDocs
): McpTool {
  const schema = buildSchema(def, spec.path, docs);
  const pathNames = templatePathNames(spec.path);
  return {
    name: toolName(def.operationId),
    description: def.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return { content: [{ type: "text", text: `Invalid input: ${detail}` }], isError: true };
      }
      const data: Record<string, unknown> = parsed.data;
      const pathParams: Record<string, string> = {};
      for (const name of pathNames) {
        pathParams[name] = String(data[name]);
      }
      const query: Query = {};
      for (const name of def.query ?? []) {
        const value = data[name];
        if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
          query[name] = value;
        }
      }
      try {
        const result = await client.request(spec.method, spec.path, {
          pathParams,
          query,
          body: def.body === true ? data.body : undefined,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build every tool of a table bound to one client. */
export function createTools(
  rows: readonly ToolRow[],
  endpoints: readonly EndpointSpec[],
  client: McpToolClient,
  docs: ToolDocs
): readonly McpTool[] {
  return rows.map((row) => {
    const spec = endpoints.find((entry) => entry.operationId === row.operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operation: ${row.operationId}`);
    }
    return makeTool(row, spec, client, docs);
  });
}
