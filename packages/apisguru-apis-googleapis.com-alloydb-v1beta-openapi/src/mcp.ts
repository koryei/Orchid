import { z } from "zod";
import { OrchidClient, type ClientOptions, type Method } from "./client";
import { ENDPOINT_PARAMS, SDK_ENDPOINTS, hasBody, methodName, toolName } from "./endpoints";
import { MAX_PAYLOAD_BYTES, MAX_STRING_LENGTH, isDangerousKey, redactSecrets } from "./safety";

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
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the AlloyDB API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<Record<string, unknown>> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-alloydb-v1beta-openapi";
const SERVER_VERSION = "0.0.1";

/** Input keys whose values are treated as secrets when reporting errors. */
const SECRET_KEYS: ReadonlySet<string> = new Set([
  "accessToken",
  "oauthToken",
  "key",
  "authorization",
  "token",
  "password",
  "secret",
]);

/** Collect secret-looking values from a raw tool input so they can be redacted. */
export function secretsOf(input: unknown, depth = 0): readonly string[] {
  if (depth > 8 || input === null || typeof input !== "object") {
    return [];
  }
  const out: string[] = [];
  if (Array.isArray(input)) {
    for (const child of input) {
      out.push(...secretsOf(child, depth + 1));
    }
    return out;
  }
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "string" && SECRET_KEYS.has(key)) {
      out.push(value);
    } else {
      out.push(...secretsOf(value, depth + 1));
    }
  }
  return out;
}

/** Bounded string: rejects oversized payloads before they reach the SDK. */
const bounded = (): z.ZodString => z.string().min(1).max(MAX_STRING_LENGTH);

/** Rejects prototype-polluting keys at any depth of a JSON body. */
const safeJson = (value: unknown): boolean => {
  const stack: unknown[] = [value];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    nodes += 1;
    if (nodes > 5_000) {
      return false;
    }
    if (Array.isArray(entry)) {
      for (const child of entry) {
        stack.push(child);
      }
    } else if (entry !== null && typeof entry === "object") {
      for (const [key, child] of Object.entries(entry as Record<string, unknown>)) {
        if (isDangerousKey(key)) {
          return false;
        }
        stack.push(child);
      }
    }
  }
  return true;
};

/** Validate the RAW body so polluting keys cannot be dropped by a parse step first. */
const bodyField = z
  .unknown()
  .superRefine((value, ctx) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body must be a JSON object" });
      return;
    }
    if (!safeJson(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body contains a forbidden key" });
      return;
    }
    let size = 0;
    try {
      size = (JSON.stringify(value) ?? "").length;
    } catch {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body must be JSON-serialisable" });
      return;
    }
    if (size > MAX_PAYLOAD_BYTES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body is too large" });
    }
  })
  .transform((value) => value as Record<string, unknown>);

const resourceField = bounded().describe("Fully-qualified resource name, e.g. projects/p/locations/l/clusters/c");

const queryFields = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: bounded().optional().describe("OAuth access token overriding the client token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: bounded().optional().describe("JSONP callback name"),
  fields: bounded().optional().describe("Selector for a partial response"),
  key: bounded().optional().describe("API key"),
  oauthToken: bounded().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: bounded().optional().describe("Quota user for server-side applications"),
  uploadProtocol: bounded().optional().describe("Upload protocol"),
  uploadType: bounded().optional().describe("Legacy upload protocol"),
};

const listFields = {
  pageSize: z.number().int().positive().max(1_000).optional().describe("Maximum number of results to return"),
  pageToken: bounded().optional().describe("Token from a previous page of results"),
  filter: bounded().optional().describe("Filtering expression for the list results"),
  orderBy: bounded().optional().describe("Ordering hint for the list results"),
};

const opFields = {
  requestId: bounded().optional().describe("Optional UUID request id for idempotent retries"),
  validateOnly: z.boolean().optional().describe("Validate the request without executing it"),
  updateMask: bounded().optional().describe("Field mask of the fields to overwrite"),
  allowMissing: z.boolean().optional().describe("Allow missing fields in the update mask"),
  view: z
    .enum(["INSTANCE_VIEW_UNSPECIFIED", "INSTANCE_VIEW_BASIC", "INSTANCE_VIEW_FULL"])
    .optional()
    .describe("The view of the instance to return"),
  backupId: bounded().optional().describe("Required. ID of the requesting object"),
  clusterId: bounded().optional().describe("Required. ID of the requesting object"),
  instanceId: bounded().optional().describe("Required. ID of the requesting object"),
  userId: bounded().optional().describe("Required. ID of the requesting object"),
};

/** Schema of one endpoint: its path parameters, the body when it writes, plus query fields. */
function schemaFor(operationId: string, method: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of ENDPOINT_PARAMS[operationId] ?? []) {
    shape[param] = resourceField;
  }
  if (method === "PATCH" || method === "POST") {
    shape.body = method === "POST" && operationId.endsWith(".cancel") ? bodyField.optional() : bodyField;
  }
  return z.object({ ...shape, ...listFields, ...opFields, ...queryFields }).strict() as z.ZodType<
    Record<string, unknown>
  >;
}

/** Short human description derived from the operation id. */
function describeEndpoint(operationId: string, method: string, path: string): string {
  const name = methodName(operationId);
  return `${name.charAt(0).toUpperCase()}${name.slice(1).replace(/([A-Z])/g, " $1").toLowerCase()} via ${method} ${path}.`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Error result with every secret-looking value stripped from the message. */
function errorResult(error: unknown, secrets: readonly string[]): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: redactSecrets(raw, secrets) }], isError: true };
}

/** Look up a table-driven method on the client, failing loudly when it is missing. */
function methodOf(client: OrchidClient, operationId: string): Method {
  const found = (client as unknown as Record<string, Method>)[methodName(operationId)];
  if (!found) {
    throw new Error(`SDK method missing for ${operationId}`);
  }
  return found;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = schemaFor(endpoint.operationId, endpoint.method);
    const call = methodOf(client, endpoint.operationId);
    const pathKey = ENDPOINT_PARAMS[endpoint.operationId]?.[0] ?? "name";
    const withBody = hasBody(endpoint.method, endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: describeEndpoint(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const secrets = secretsOf(input);
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          const detail = parsed.error.issues
            .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
            .join("; ");
          return errorResult(new Error(detail), secrets);
        }
        const values = parsed.data;
        const params: Record<string, string | number | boolean> = {};
        for (const [key, value] of Object.entries(values)) {
          if (key === "body" || key === pathKey || value === undefined || isDangerousKey(key)) {
            continue;
          }
          if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
            params[key] = value;
          }
        }
        const pathValue = String(values[pathKey] ?? "");
        try {
          return textResult(
            withBody ? await call(pathValue, values.body, params) : await call(pathValue, params)
          );
        } catch (error) {
          return errorResult(error, secrets);
        }
      },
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
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      return found
        ? found.handler(input)
        : { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
