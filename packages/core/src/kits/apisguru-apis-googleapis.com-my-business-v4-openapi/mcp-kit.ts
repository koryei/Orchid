import { z } from "zod";
import { assertSafePayload } from "./guards";
import { pathNames, type McpRow } from "./rows";
import { ApiError, OrchidClient, type QueryValue } from "./transport";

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

/** Semantic MCP server exposing every operation of the Google My Business API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const MAX_TEXT_LENGTH = 4096;
const MAX_NAME_LENGTH = 512;
const MAX_BODY_BYTES = 256 * 1024;
const MAX_BODY_DEPTH = 32;
const MAX_COUNT = 1_000_000;
const MAX_TOOL_NAME = 128;
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\r\n]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00|%0d|%0a/i;

/** Query names whose value is a bounded positive integer. */
const COUNT_PARAMS: ReadonlySet<string> = new Set(["pageSize", "answersPerQuestion", "resultCount"]);
/** Query names whose value is a boolean flag. */
const FLAG_PARAMS: ReadonlySet<string> = new Set(["validateOnly"]);

function safeText(label: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_TEXT_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), `${label} must not contain control characters`);
}

function resourceName(label: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_NAME_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), `${label} must not contain control characters`)
    .refine(
      (value) => !value.includes("..") && !ENCODED_TRAVERSAL.test(value),
      `${label} must not contain traversal`
    );
}

function measureDepth(value: unknown, depth = 0): number {
  if (depth > MAX_BODY_DEPTH) {
    return depth;
  }
  if (Array.isArray(value)) {
    let max = depth;
    for (const entry of value) {
      max = Math.max(max, measureDepth(entry, depth + 1));
    }
    return max;
  }
  if (value !== null && typeof value === "object") {
    let max = depth;
    for (const key of Object.keys(value as Record<string, unknown>)) {
      max = Math.max(max, measureDepth((value as Record<string, unknown>)[key], depth + 1));
    }
    return max;
  }
  return depth;
}

/** Validated free-form JSON request body. */
const jsonBody: z.ZodTypeAny = z
  .unknown()
  .optional()
  .superRefine((value, ctx) => {
    if (value === undefined) {
      return;
    }
    try {
      assertSafePayload(value, MAX_BODY_DEPTH);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Unsafe payload",
      });
      return;
    }
    if (measureDepth(value) > MAX_BODY_DEPTH) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Payload exceeds maximum nesting depth of ${MAX_BODY_DEPTH}`,
      });
      return;
    }
    let serialized: string;
    try {
      serialized = JSON.stringify(value) ?? "";
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload is not JSON-serializable" });
      return;
    }
    if (Buffer.byteLength(serialized, "utf8") > MAX_BODY_BYTES) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Payload exceeds maximum size of ${MAX_BODY_BYTES} bytes`,
      });
    }
  })
  .describe("JSON request body matching the OpenAPI schema of the operation");

function querySchema(name: string): z.ZodTypeAny {
  if (COUNT_PARAMS.has(name)) {
    return z.number().int().positive().max(MAX_COUNT).optional().describe(`Maximum ${name} value`);
  }
  if (FLAG_PARAMS.has(name)) {
    return z.boolean().optional().describe(`${name} flag`);
  }
  return safeText(name).optional().describe(`Optional ${name} query parameter`);
}

/** Builds the strict input schema of one endpoint row. */
export function rowSchema(row: McpRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(row.path)) {
    shape[name] = resourceName(`Path parameter ${name}`);
  }
  for (const name of row.query) {
    shape[name] = querySchema(name);
  }
  if (row.method !== "GET") {
    shape.body = jsonBody;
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

/** Builds one MCP tool bound to an SDK client. */
export function buildTool(row: McpRow, client: OrchidClient): McpTool {
  const inputSchema = rowSchema(row);
  const pathParams = pathNames(row.path);
  return {
    name: row.toolName,
    description: `${row.operationId}: ${row.method} ${row.path}`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      const values = parsed.data as Record<string, unknown>;
      const path: Record<string, string> = {};
      const query: Record<string, QueryValue> = {};
      for (const [key, value] of Object.entries(values)) {
        if (pathParams.includes(key)) {
          path[key] = String(value);
        } else if (
          key !== "body" &&
          (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
        ) {
          query[key] = value;
        }
      }
      try {
        const data = await client.request(row.method, row.path, { path, query, body: values.body });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Builds the tool catalogue of a row table bound to a client. */
export function buildTools(rows: readonly McpRow[], client: OrchidClient): readonly McpTool[] {
  return rows.map((row) => buildTool(row, client));
}

/** Builds a semantic MCP server over a ready tool catalogue. */
export function buildServer(name: string, version: string, tools: readonly McpTool[]): McpServer {
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return {
          content: [{ type: "text", text: `Unknown tool: ${toolName.slice(0, MAX_TOOL_NAME)}` }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}
