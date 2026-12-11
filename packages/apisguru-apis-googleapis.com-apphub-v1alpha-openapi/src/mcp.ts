/**
 * Semantic MCP server for the App Hub API. One tool per OpenAPI operation, all
 * derived from `SDK_ENDPOINTS`: each tool gets a strict Zod input schema built
 * from the operation's path parameters, query parameters and request body, and
 * a handler that executes the matching SDK request.
 */
import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type QueryParams, type QueryValue } from "./client";
import { checkBounds } from "./hardening";
import { findPoisonKey } from "./safety";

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

/** Semantic MCP server exposing every operation of the App Hub API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-apphub-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

/** Maximum nesting depth accepted by the free-form JSON schema. */
export const MAX_SCHEMA_DEPTH = 8;
/** Maximum node count accepted by the free-form JSON schema. */
export const MAX_SCHEMA_NODES = 2_000;
/** Maximum length of a resource name accepted by a tool schema. */
export const MAX_RESOURCE_NAME = 1_024;
/** Maximum length of a free-text query parameter. */
export const MAX_QUERY_TEXT = 4_096;
/** Maximum number of entries in a list parameter. */
export const MAX_LIST_ITEMS = 256;
/** Maximum length of an error message echoed back through an MCP result. */
const MAX_ERROR_TEXT = 512;

const zResourceName = z.string().min(1).max(MAX_RESOURCE_NAME);
const zQueryText = z.string().max(MAX_QUERY_TEXT);

/** Refuse strings longer than the query-text budget anywhere inside a value. */
function assertTextBounds(value: unknown, maxText: number): void {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node === "string") {
      if (node.length > maxText) {
        throw new Error(`Text exceeds ${maxText} characters`);
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        stack.push(key, record[key]);
      }
    }
  }
}

/**
 * Free-form JSON object with bounded size, bounded depth, bounded strings and a
 * refusal of prototype-polluting keys. The checks run on the RAW value before
 * Zod turns it into a record, because rebuilding a record would silently drop
 * `__proto__`.
 */
function jsonSchema(required: boolean): z.ZodType<Record<string, unknown>, z.ZodTypeDef, unknown> {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      if (value === undefined) {
        if (required) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Required JSON object" });
        }
        return;
      }
      if (value === null || typeof value !== "object" || Array.isArray(value)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Expected a JSON object" });
        return;
      }
      if (findPoisonKey(value) !== null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Prototype-polluting key rejected" });
        return;
      }
      try {
        checkBounds(value, MAX_SCHEMA_DEPTH, MAX_SCHEMA_NODES);
        assertTextBounds(value, MAX_QUERY_TEXT);
      } catch (error) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: error instanceof Error ? error.message : "Payload out of bounds",
        });
      }
    })
    .transform((value) => value as Record<string, unknown>);
}

const zJson = jsonSchema(false);
const zBody = jsonSchema(true);

const zPolicy = z
  .object({
    version: z.number().int().min(0).max(1_000).optional(),
    bindings: z.array(zJson).max(MAX_LIST_ITEMS).optional(),
    auditConfigs: z.array(zJson).max(MAX_LIST_ITEMS).optional(),
    etag: zQueryText.optional(),
  })
  .strict();

const PAGE_FIELDS: Readonly<Record<string, z.ZodTypeAny>> = {
  filter: zQueryText.optional().describe("Filter expression (AIP-160)"),
  orderBy: zQueryText.optional().describe("Hint for how to order the results"),
  pageSize: z.number().int().nonnegative().max(1_000).optional().describe("Maximum number of results to return"),
  pageToken: zQueryText.optional().describe("Token identifying the page of results to return"),
};

const PLACEHOLDER = /\{([A-Za-z0-9_.]+)\}/g;
const MUTATING = new Set(["POST", "PATCH"]);
const CRUD_VERBS = new Set(["list", "get", "create", "delete", "patch", "update"]);

/** Names of the `{placeholder}` slots of a path template. */
function pathParamNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function snake(text: string): string {
  return text
    .replace(/([A-Z])/g, "_$1")
    .toLowerCase()
    .replace(/^_/, "");
}

function camel(text: string): string {
  return text.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase());
}

function singular(text: string): string {
  return text.replace(/s$/, "");
}

/** Stable tool name: the verb plus its resource, e.g. `list_locations`. */
function toolName(operationId: string): string {
  const parts = operationId.split(".");
  const verb = parts.pop() ?? operationId;
  const resource = parts.pop() ?? "";
  if (!CRUD_VERBS.has(verb)) {
    return snake(verb);
  }
  return `${snake(verb)}_${snake(verb === "list" ? resource : singular(resource))}`;
}

/** Name of the request-body field, or `null` when the operation has no body. */
function bodyFieldName(method: string, path: string, operationId: string): string | null {
  if (method === "PATCH") {
    const parts = operationId.split(".");
    return camel(singular(parts[parts.length - 2] ?? "resource"));
  }
  if (method === "POST" && !path.includes(":")) {
    return camel(singular(path.split("/").pop() ?? "resource"));
  }
  return null;
}

interface QueryField {
  readonly key: string;
  readonly param: string;
  readonly schema: z.ZodTypeAny;
}

/** Query parameters of an operation, keyed by their tool input name. */
function queryFields(method: string, path: string): QueryField[] {
  const fields: QueryField[] = [];
  if (method === "GET") {
    if (path.endsWith(":getIamPolicy")) {
      fields.push({
        key: "requestedPolicyVersion",
        param: "options.requestedPolicyVersion",
        schema: z.number().int().min(0).max(64).optional().describe("Maximum policy version used to format the policy"),
      });
    } else if (path.split("/").length > 3) {
      for (const key of Object.keys(PAGE_FIELDS)) {
        fields.push({ key, param: key, schema: PAGE_FIELDS[key] ?? z.unknown() });
      }
    }
  }
  if (method === "DELETE" || MUTATING.has(method)) {
    fields.push({
      key: "requestId",
      param: "requestId",
      schema: zQueryText.optional().describe("Idempotency token (UUID) for the request"),
    });
  }
  if (method === "PATCH") {
    fields.push({
      key: "updateMask",
      param: "updateMask",
      schema: zQueryText.optional().describe("Comma separated field mask of the fields to overwrite"),
    });
  }
  return fields;
}

/** Extra body fields of the custom-verb operations. */
function verbFields(path: string): Record<string, z.ZodTypeAny> {
  if (path.endsWith(":setIamPolicy")) {
    return { policy: zPolicy.describe("Policy to apply"), updateMask: zQueryText.optional() };
  }
  if (path.endsWith(":testIamPermissions")) {
    return {
      permissions: z
        .array(z.string().min(1).max(256))
        .min(1)
        .max(MAX_LIST_ITEMS)
        .describe("Permissions to check for the resource"),
    };
  }
  return {};
}

interface ToolShape {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly bodyField: string | null;
  readonly queryFields: readonly QueryField[];
  readonly bodyKeys: readonly string[];
}

/** Build the strict Zod input schema and handler metadata of one operation. */
function toolShape(endpoint: (typeof SDK_ENDPOINTS)[number]): ToolShape {
  const { method, path, operationId } = endpoint;
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = zResourceName.describe(`Resource name of the {${name}} path parameter`);
  }
  const bodyField = bodyFieldName(method, path, operationId);
  if (bodyField !== null) {
    shape[bodyField] = zBody.describe("Request body of the operation");
  }
  const extra = verbFields(path);
  for (const key of Object.keys(extra)) {
    shape[key] = extra[key] ?? z.unknown();
  }
  const fields = queryFields(method, path);
  if (method === "POST" && bodyField !== null && !path.includes(":")) {
    const idKey = `${bodyField}Id`;
    const idSchema = zResourceName.optional().describe(`Required identifier of the created ${bodyField}`);
    shape[idKey] = idSchema;
    fields.push({ key: idKey, param: idKey, schema: idSchema });
  }
  for (const field of fields) {
    shape[field.key] = field.schema;
  }
  return {
    name: toolName(operationId),
    description: `App Hub ${operationId} (${method} ${path}).`,
    method,
    path,
    operationId,
    inputSchema: z.object(shape).strict(),
    bodyField,
    queryFields: fields,
    bodyKeys: Object.keys(extra),
  };
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /(access_token|api_key|apikey|token|password|secret)=([^&\s"']+)/gi,
];

/** Strip credential material from a message before it leaves the process. */
function redactText(text: string): string {
  let output = text;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, (match: string, name?: string): string =>
      name === undefined ? "Bearer [REDACTED]" : `${name}=[REDACTED]`
    );
  }
  return output;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

/** Build an error result that never echoes credentials or oversized messages. */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactText(raw).slice(0, MAX_ERROR_TEXT);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      content: [{ type: "text", text: `Invalid input: ${parsed.error.issues[0]?.message ?? "schema mismatch"}` }],
      isError: true,
    };
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Assemble the request body of an operation from its parsed tool input. */
function bodyOf(parsed: Record<string, unknown>, shape: ToolShape): unknown {
  if (shape.bodyField !== null) {
    return parsed[shape.bodyField];
  }
  if (shape.bodyKeys.length === 0) {
    return undefined;
  }
  const body: Record<string, unknown> = {};
  for (const key of shape.bodyKeys) {
    if (parsed[key] !== undefined) {
      body[key] = parsed[key];
    }
  }
  return Object.keys(body).length > 0 ? body : undefined;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const shape = toolShape(endpoint);
    const schema = shape.inputSchema;
    return {
      name: shape.name,
      description: shape.description,
      method: shape.method,
      path: shape.path,
      operationId: shape.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed) => {
          const pathParams: Record<string, string> = {};
          for (const name of pathParamNames(shape.path)) {
            pathParams[name] = String(parsed[name]);
          }
          const query: QueryParams = {};
          for (const field of shape.queryFields) {
            const value = parsed[field.key];
            if (value !== undefined && value !== null) {
              query[field.param] = value as QueryValue;
            }
          }
          return client.request(shape.method, shape.path, {
            pathParams,
            query,
            body: bodyOf(parsed, shape),
          });
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
