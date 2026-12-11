import { z } from "zod";
import {
  ApiError,
  MAX_DEPTH,
  MAX_STRING,
  OrchidClient,
  SDK_ENDPOINTS,
  type JsonApiResponse,
  type RequestParams,
} from "./client";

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

/** Semantic MCP server exposing every operation of the OSF APIv2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-osf.io-2.0-openapi";
const SERVER_VERSION = "2.0.0";
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const UNSAFE_TEXT = /[\r\n\0]/;
const MAX_ENTRIES = 1_000;
const MAX_ARRAY = 10_000;

/**
 * Walks untrusted input iteratively (no recursion, so deep nesting cannot
 * exhaust the stack) and reports the first hostile property: a prototype
 * key, a CRLF sequence, an oversized string or excessive nesting.
 */
export function scanUnsafeInput(value: unknown): string | null {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    if (item.depth > MAX_DEPTH) {
      return `Input nesting exceeds ${MAX_DEPTH} levels`;
    }
    const node = item.node;
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        return "Input string exceeds the size limit";
      }
      continue;
    }
    if (Array.isArray(node)) {
      if (node.length > MAX_ARRAY) {
        return "Input array exceeds the size limit";
      }
      for (const child of node) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      const entries = Object.entries(node as Record<string, unknown>);
      if (entries.length > MAX_ENTRIES) {
        return "Input object exceeds the size limit";
      }
      for (const [key, child] of entries) {
        if (DANGEROUS_KEYS.has(key)) {
          return `Forbidden key: ${key}`;
        }
        if (key.length > 256 || UNSAFE_TEXT.test(key)) {
          return "Invalid key in input";
        }
        stack.push({ node: child, depth: item.depth + 1 });
      }
    }
  }
  return null;
}

function scalarProblem(item: unknown): string | null {
  if (typeof item === "string") {
    if (item.length > MAX_STRING) {
      return "Value exceeds the size limit";
    }
    if (UNSAFE_TEXT.test(item)) {
      return "Invalid value: CRLF or NUL byte";
    }
    return null;
  }
  if (typeof item === "number" || typeof item === "boolean" || item === null) {
    return null;
  }
  return "Values must be strings, numbers, booleans or null";
}

function queryItemProblem(item: unknown): string | null {
  if (Array.isArray(item)) {
    if (item.length > MAX_ARRAY) {
      return "Query array exceeds the size limit";
    }
    for (const entry of item) {
      const problem = scalarProblem(entry);
      if (problem) {
        return problem;
      }
    }
    return null;
  }
  return scalarProblem(item);
}

function recordProblem(value: unknown, itemCheck: (item: unknown) => string | null): string | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return "Expected an object";
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_ENTRIES) {
    return "Object exceeds the size limit";
  }
  for (const [key, item] of entries) {
    if (DANGEROUS_KEYS.has(key)) {
      return `Forbidden key: ${key}`;
    }
    if (key.length > 256 || UNSAFE_TEXT.test(key)) {
      return "Invalid key in input";
    }
    const problem = itemCheck(item);
    if (problem) {
      return problem;
    }
  }
  return null;
}

function validatedRecord(
  itemCheck: (item: unknown) => string | null,
  description: string
): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((value: unknown, ctx: z.RefinementCtx) => {
      if (value === undefined) {
        return;
      }
      const problem = recordProblem(value, itemCheck);
      if (problem) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
      }
    })
    .transform((value: unknown) => value)
    .describe(description);
}

const querySchema = validatedRecord(queryItemProblem, "Query-string parameters");

const headersSchema = validatedRecord(scalarProblem, "Extra headers");

const bodySchema = z
  .unknown()
  .superRefine((value: unknown, ctx: z.RefinementCtx) => {
    if (value === undefined) {
      return;
    }
    const problem = scanUnsafeInput(value);
    if (problem) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
    }
  })
  .describe("JSON request body (JSON-API document with a data member)");

/** Placeholder names of a path template, e.g. `["node_id", "provider"]`. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1]?.trim();
    if (name) {
      names.push(name);
    }
  }
  return names;
}

function pathSchemaFor(path: string): z.ZodTypeAny {
  const names = pathParamNames(path);
  if (names.length === 0) {
    return validatedRecord(scalarProblem, "Values for the {placeholder} segments of the path");
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    shape[name] = z
      .string()
      .min(1)
      .max(512)
      .optional()
      .describe(`Value for the {${name}} path segment`);
  }
  return z
    .object(shape)
    .strict()
    .optional()
    .describe(`Path parameters: ${names.join(", ")}`);
}

/** Builds the strict Zod input schema of one operation. */
export function toolInputSchema(path: string): z.ZodTypeAny {
  return z
    .object({
      path: pathSchemaFor(path),
      query: querySchema,
      body: bodySchema,
      headers: headersSchema,
    })
    .strict();
}

/** Input schema of the parameterless catalogue entry. */
export const MCP_INPUT_SCHEMA = toolInputSchema("/");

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

function toolName(operationId: string, method: string, path: string): string {
  const normalized = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (normalized.length > 0 && /^[A-Za-z]/.test(normalized)) {
    return normalized.toLowerCase();
  }
  const slug = path.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${method.toLowerCase()}_${slug || "root"}`.toLowerCase();
}

/** Builds the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    let name = toolName(endpoint.operationId, endpoint.method, endpoint.path);
    if (used.has(name)) {
      let suffix = 2;
      while (used.has(`${name}_${suffix}`)) {
        suffix += 1;
      }
      name = `${name}_${suffix}`;
    }
    used.add(name);
    const inputSchema = toolInputSchema(endpoint.path);
    return {
      name,
      description: `OSF APIv2 ${endpoint.method} ${endpoint.path} (operationId: ${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as unknown as RequestParams;
        try {
          const response: JsonApiResponse = await client.request(endpoint.method, endpoint.path, {
            path: data.path,
            query: data.query,
            body: data.body,
            headers: data.headers,
          });
          return textResult(response);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Builds a semantic MCP server over an SDK client. */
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
