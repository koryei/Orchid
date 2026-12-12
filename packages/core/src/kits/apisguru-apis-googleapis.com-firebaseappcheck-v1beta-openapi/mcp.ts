/**
 * Semantic MCP surface of the Firebase App Check API.
 *
 * Every tool is generated from the same route table as the SDK: the path
 * parameters of a row become required schema fields, its query keys become
 * optional ones, and the handler forwards the parsed input to the matching
 * typed SDK method. No tool is typed out by hand.
 */
import { z } from "zod";
import { ROUTES, type Route, type OrchidClientMethods } from "./methods";
import { MAX_BODY_BYTES, assertSafeJson, redactSecrets, type Transport } from "./transport";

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

/** Semantic MCP server exposing every operation of the Firebase App Check API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-firebaseappcheck-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

/** Longest accepted resource name, query value or string body field. */
export const MAX_SCHEMA_STRING = 1_024;
/** Deepest accepted tool input, checked before Zod ever recurses. */
export const MAX_INPUT_DEPTH = 64;
/** Largest accepted tool input, counted in JSON nodes. */
export const MAX_INPUT_NODES = 20_000;
/** Longest error text echoed back to an MCP caller. */
export const MAX_ERROR_TEXT = 512;

const COMMON_QUERY = ["fields", "prettyPrint", "quotaUser"] as const;

/**
 * Rejects path traversal, encoded separators, backslashes and control
 * characters in a resource name.
 */
export function isUnsafeName(value: string): boolean {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  return [value, decoded].some(
    (candidate) =>
      /(^|[/\\])\.\.?([/\\]|$)/.test(candidate) ||
      /%2e%2e|%2f|%5c/i.test(candidate) ||
      /[\\\u0000-\u001f\u007f]/.test(candidate)
  );
}

/**
 * Iteratively bounds an untrusted tool input before any schema recursion, so
 * deep nesting or pathological fan-out can never exhaust the stack.
 */
export function exceedsInputBounds(input: unknown): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 0 }];
  const seen = new WeakSet<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) break;
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES || depth > MAX_INPUT_DEPTH) {
      return true;
    }
    if (node === null || typeof node !== "object") continue;
    if (seen.has(node)) continue;
    seen.add(node);
    const children = Array.isArray(node) ? node : Object.values(node);
    for (const child of children) {
      stack.push({ node: child, depth: depth + 1 });
    }
  }
  return false;
}

function safeName(what: string, example: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_SCHEMA_STRING)
    .refine((value) => !isUnsafeName(value), {
      message: `${what} must not contain path traversal, encoded separators or control characters`,
    })
    .describe(`${what}, e.g. ${example}`);
}

const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  app: safeName("Relative app resource name", "projects/123/apps/1:1234567890:ios:abcdef"),
  parent: safeName("Relative parent resource name", "projects/123"),
  name: safeName("Relative resource name", "projects/123/services/oauth2.googleapis.com/resourcePolicies/abc"),
  project: safeName("Project resource name", "projects/123"),
};

function pathSchema(param: string): z.ZodTypeAny {
  return PATH_SCHEMAS[param] ?? safeName("Relative resource name", "projects/123");
}

const jsonBody = z
  .record(z.string(), z.unknown())
  .superRefine((value, ctx) => {
    try {
      assertSafeJson(value);
      if (JSON.stringify(value).length > MAX_BODY_BYTES) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `JSON body exceeds ${MAX_BODY_BYTES} bytes`,
        });
      }
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? redactSecrets(error.message) : "Unsafe JSON body",
      });
    }
  })
  .describe("JSON request body forwarded verbatim to the API operation");

const namesField = z
  .array(z.string().min(1).max(MAX_SCHEMA_STRING))
  .min(1)
  .max(100)
  .describe("Relative resource names of the configurations to retrieve (max 100)");

const COMMON_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  fields: z
    .string()
    .min(1)
    .max(MAX_SCHEMA_STRING)
    .optional()
    .describe("Selector specifying which fields to include in a partial response"),
  prettyPrint: z.boolean().optional().describe("Return response with indentation and line breaks"),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identity for this call"),
};

function snakeCase(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** First path segment of a route, without a verb suffix after a colon. */
function segmentOf(rest: string): string {
  return (rest.split("/")[0] ?? "").split(":")[0] ?? "";
}

/** MCP tool name of one route, following the `<resource>_<verb>` convention. */
export function toolNameOf(row: Route): string {
  const path = row.template.replace("/v1beta/", "");
  if (path.startsWith("{app}:")) {
    return `projects_apps_${snakeCase(path.slice("{app}:".length))}`;
  }
  if (path.startsWith("{project}:")) {
    return `projects_${snakeCase(path.slice("{project}:".length))}`;
  }
  if (path.startsWith("{name}")) {
    const verb = row.method === "DELETE" ? "delete" : row.method === "PATCH" ? "patch" : "get";
    return `projects_services_resource_policies_${verb}`;
  }
  const rest = path.slice("{parent}/".length);
  const suffix = rest.endsWith(":batchGet")
    ? "batch_get"
    : rest.endsWith(":batchUpdate")
      ? "batch_update"
      : row.method === "GET"
        ? "list"
        : "create";
  if (rest.startsWith("apps/-/")) {
    const segment = (rest.split("/")[2] ?? "").split(":")[0] ?? "";
    return `projects_apps_${snakeCase(segment)}_${suffix}`;
  }
  const segment = segmentOf(rest);
  if (segment === "debugTokens") return `projects_apps_debug_tokens_${suffix}`;
  if (segment === "resourcePolicies") return `projects_services_resource_policies_${suffix}`;
  return `projects_services_${suffix}`;
}

/** Operation id of one route, namespaced by the API. */
export function operationIdOf(row: Route): string {
  return `firebaseappcheck.${toolNameOf(row).replace(/_/g, ".")}`;
}

/** Builds the strict input schema of one route from its template and body. */
function schemaOf(row: Route): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of row.template.matchAll(/\{([^}]+)\}/g)) {
    const param = match[1];
    if (param !== undefined) {
      shape[param] = pathSchema(param);
    }
  }
  if (row.single !== undefined) {
    shape[row.single] = namesField;
  }
  for (const key of row.params ?? []) {
    shape[key] =
      key === "pageSize"
        ? z.number().int().min(1).optional().describe("Maximum number of items to return")
        : z
            .string()
            .min(1)
            .max(MAX_SCHEMA_STRING)
            .optional()
            .describe(`Optional \`${key}\` query parameter`);
  }
  if (row.body === "required") {
    shape["body"] = jsonBody;
  }
  for (const [key, schema] of Object.entries(COMMON_FIELDS)) {
    shape[key] = schema;
  }
  return z.object(shape).strict();
}

function truncate(text: string): string {
  return text.length > MAX_ERROR_TEXT ? `${text.slice(0, MAX_ERROR_TEXT)}[truncated]` : text;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = truncate(redactSecrets(raw));
  const status =
    typeof error === "object" && error !== null && "status" in error
      ? Number((error as { status?: unknown }).status ?? 0)
      : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function pick(input: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const value = input[key];
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/** Builds one tool per route, each bound to the matching SDK method. */
export function createMcpTools(client: Transport & OrchidClientMethods): readonly McpTool[] {
  return ROUTES.map((row) => {
    const schema = schemaOf(row);
    const path = row.template;
    return {
      name: toolNameOf(row),
      description: `${operationIdOf(row)}: ${row.method} ${path}`,
      method: row.method,
      path,
      operationId: operationIdOf(row),
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        if (exceedsInputBounds(input)) {
          return errorResult(new Error("Tool input exceeds maximum depth or size"));
        }
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        const args: unknown[] = [];
        for (const match of path.matchAll(/\{([^}]+)\}/g)) {
          const param = match[1];
          args.push(param === undefined ? undefined : values[param]);
        }
        if (row.body === "required") {
          args.push(values["body"]);
        }
        if (row.single !== undefined) {
          args.push(values[row.single]);
        }
        if (row.params !== undefined) {
          args.push(pick(values, row.params));
        }
        args.push({ query: pick(values, COMMON_QUERY) });
        const method = (client as unknown as Record<string, (...callArgs: unknown[]) => Promise<unknown>>)[
          row.name
        ];
        if (!method) {
          return errorResult(new Error(`Unsupported operation: ${row.name}`));
        }
        try {
          return textResult(await method.apply(client, args));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: Transport & OrchidClientMethods): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}
