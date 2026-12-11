import { z } from "zod";
import { ApiError, CloudChannelClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Cloud Channel API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudchannel-v1-openapi";
const SERVER_VERSION = "0.0.1";
const MAX_MESSAGE_LENGTH = 500;
const POLLUTION_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Bounded string schema that rejects control characters (linear-time checks only). */
function safeString(max: number, description?: string): z.ZodType<string> {
  const schema = z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL_CHARS.test(value), { message: "must not contain control characters" });
  return description === undefined ? schema : schema.describe(description);
}

const guardedKey = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !POLLUTION_KEYS.has(key), { message: "property name is not allowed" });

const jsonScalar = z.union([z.string().max(4096), z.number().finite(), z.boolean(), z.null()]);

const jsonBody = z
  .record(guardedKey, z.union([jsonScalar, z.array(jsonScalar).max(64), z.record(guardedKey, jsonScalar)]))
  .refine((value) => Object.keys(value).length <= 64, { message: "too many properties" })
  .describe("JSON request body forwarded to the API");

const pageSize = z.number().int().min(1).max(1000).describe("Requested page size");
const pageToken = safeString(1024, "Token for a page of results");

/** Query parameters shared by every Google API operation. */
const commonShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: safeString(4096, "OAuth access token query parameter").optional(),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: safeString(128, "JSONP callback name").optional(),
  fields: safeString(1024, "Partial response field selector").optional(),
  key: safeString(128, "API key for the request").optional(),
  oauthToken: safeString(4096, "OAuth 2.0 token for the current user").optional(),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
  quotaUser: safeString(40, "Quota identifier for server-side use").optional(),
  uploadType: safeString(64, "Legacy upload protocol (media, multipart)").optional(),
  uploadProtocol: safeString(64, "Upload protocol (raw, multipart)").optional(),
} as const;

/** Operation query parameters, each bounded so hostile input fails fast. */
const queryShape = {
  account: safeString(1024, "Reseller account resource name").optional(),
  customer: safeString(1024, "Customer resource name").optional(),
  entitlement: safeString(1024, "Entitlement resource name").optional(),
  filter: safeString(1024, "Filter expression").optional(),
  languageCode: safeString(35, "BCP-47 language code").optional(),
  pageSize: pageSize.optional(),
  pageToken: pageToken.optional(),
  showFutureOffers: z.boolean().optional().describe("Include future Offers"),
  skus: z.array(safeString(1024)).min(1).max(64).optional().describe("SKUs to check eligibility for"),
  updateMask: safeString(1024, "Field mask of updated fields").optional(),
  view: z.enum(["UNSPECIFIED", "BASIC", "FULL"]).optional().describe("Level of detail in the response"),
} as const;

const QUERY_KEYS = Object.keys(queryShape);
const COMMON_KEYS = Object.keys(commonShape);

function pathSchema(field: string, description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(1024)
    .describe(description)
    .refine((value) => !CONTROL_CHARS.test(value), { message: `${field} must not contain control characters` })
    .refine((value) => !value.includes("..") && !value.includes("\\") && !value.includes("?") && !value.includes("#"), {
      message: `${field} must not contain path traversal sequences`,
    })
    .refine((value) => !/%2e|%2f|%5c/i.test(value), { message: `${field} must not contain encoded path separators` });
}

const PATH_DESCRIPTIONS: Readonly<Record<string, string>> = {
  parent: "Resource name of the parent, for example accounts/A1 or accounts/A1/customers/C1",
  name: "Resource name of the target resource, for example accounts/A1/customers/C1/entitlements/E1",
};

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function redactSecrets(text: string): string {
  const capped = text.length > MAX_MESSAGE_LENGTH ? text.slice(0, MAX_MESSAGE_LENGTH) : text;
  return capped.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]");
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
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
    const detail = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`).join("; ");
    return errorResult(new Error(detail));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Path placeholders of a template, for example `["parent"]` for `/v1/{parent}/skus`. */
function placeholders(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** snake_case tool name derived from an operationId (`listProducts` -> `list_products`). */
function toolName(operationId: string): string {
  return operationId.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function buildSchema(method: string, path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = { ...commonShape, ...queryShape };
  for (const field of placeholders(path)) {
    shape[field] = pathSchema(field, PATH_DESCRIPTIONS[field] ?? `Resource name for the {${field}} path segment`);
  }
  if (method === "POST" || method === "PATCH" || method === "PUT") {
    shape["body"] = jsonBody.optional();
  }
  return z.object(shape).strict();
}

function invoke(
  client: CloudChannelClient,
  op: { method: string; path: string },
  parsed: Record<string, unknown>
): Promise<unknown> {
  const fields = placeholders(op.path);
  const pathFields = new Set(fields);
  const pathParams: Record<string, string | number | boolean> = {};
  for (const field of fields) {
    const value = parsed[field];
    if (typeof value !== "string") {
      throw new Error(`Missing required path parameter: ${field}`);
    }
    pathParams[field] = value;
  }
  const args: Record<string, unknown> = { pathParams };
  for (const field of [...QUERY_KEYS, ...COMMON_KEYS]) {
    if (pathFields.has(field)) {
      continue;
    }
    const value = parsed[field];
    if (value !== undefined) {
      args[field] = value;
    }
  }
  const body = parsed["body"];
  if (body !== undefined) {
    args["body"] = body;
  }
  return client.call(op.method, op.path, args);
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudChannelClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((op) => {
    const schema = buildSchema(op.method, op.path);
    return {
      name: toolName(op.operationId),
      description: `${op.method} ${op.path} - ${op.operationId} operation of the Cloud Channel API`,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, async (parsed): Promise<unknown> => invoke(client, op, parsed as Record<string, unknown>)),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudChannelClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolName_, input) => {
      const tool = tools.find((entry) => entry.name === toolName_);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName_}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudChannelClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudChannelClient());

export type { ClientOptions };
