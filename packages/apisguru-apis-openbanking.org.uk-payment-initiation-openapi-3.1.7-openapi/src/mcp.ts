import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type FapiHeaders, type JsonValue } from "./client";
import { MAX_PATH_PARAM_LENGTH, assertSafeJson, assertSafePathParam, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Payment Initiation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-openbanking.org.uk-payment-initiation-openapi-3.1.7-openapi";
const SERVER_VERSION = "3.1.7";

const HEADER_FIELDS = [
  "authorization",
  "xFapiAuthDate",
  "xFapiCustomerIpAddress",
  "xFapiInteractionId",
  "xCustomerUserAgent",
  "xIdempotencyKey",
  "xJwsSignature",
] as const;

const headerShape: Record<string, z.ZodTypeAny> = {
  authorization: z.string().min(1).max(4096).optional().describe("OAuth2 bearer token (Authorization header)"),
  xFapiAuthDate: z
    .string()
    .min(1)
    .max(128)
    .optional()
    .describe("RFC 7231 full date of the PSU's last login, e.g. Sun, 10 Sep 2017 19:43:31 UTC"),
  xFapiCustomerIpAddress: z.string().min(1).max(64).optional().describe("IP address of the PSU"),
  xFapiInteractionId: z.string().min(1).max(128).optional().describe("RFC4122 correlation id"),
  xCustomerUserAgent: z.string().min(1).max(512).optional().describe("User agent the PSU is using"),
  xIdempotencyKey: z.string().min(1).max(40).optional().describe("Idempotency key, valid for 24 hours"),
  xJwsSignature: z.string().min(1).max(8192).optional().describe("Detached JWS signature of the payload"),
};

/** One row of the tool table; the operation itself comes from `SDK_ENDPOINTS`. */
interface ToolRow {
  readonly name: string;
  readonly summary: string;
  readonly pathParam?: string;
  readonly hasBody?: boolean;
}

const TOOL_ROWS: readonly ToolRow[] = [
  { name: "create_domestic_payment_consent", summary: "Create a domestic payment consent", hasBody: true },
  { name: "get_domestic_payment_consent", summary: "Read a domestic payment consent", pathParam: "ConsentId" },
  { name: "get_domestic_payment_consent_funds_confirmation", summary: "Check funds availability for a domestic payment consent", pathParam: "ConsentId" },
  { name: "create_domestic_payment", summary: "Create a domestic payment", hasBody: true },
  { name: "get_domestic_payment", summary: "Read a domestic payment", pathParam: "DomesticPaymentId" },
  { name: "get_domestic_payment_details", summary: "Read the payment details of a domestic payment", pathParam: "DomesticPaymentId" },
  { name: "create_domestic_scheduled_payment_consent", summary: "Create a domestic scheduled payment consent", hasBody: true },
  { name: "get_domestic_scheduled_payment_consent", summary: "Read a domestic scheduled payment consent", pathParam: "ConsentId" },
  { name: "create_domestic_scheduled_payment", summary: "Create a domestic scheduled payment", hasBody: true },
  { name: "get_domestic_scheduled_payment", summary: "Read a domestic scheduled payment", pathParam: "DomesticScheduledPaymentId" },
  { name: "get_domestic_scheduled_payment_details", summary: "Read the payment details of a domestic scheduled payment", pathParam: "DomesticScheduledPaymentId" },
  { name: "create_domestic_standing_order_consent", summary: "Create a domestic standing order consent", hasBody: true },
  { name: "get_domestic_standing_order_consent", summary: "Read a domestic standing order consent", pathParam: "ConsentId" },
  { name: "create_domestic_standing_order", summary: "Create a domestic standing order", hasBody: true },
  { name: "get_domestic_standing_order", summary: "Read a domestic standing order", pathParam: "DomesticStandingOrderId" },
  { name: "get_domestic_standing_order_details", summary: "Read the payment details of a domestic standing order", pathParam: "DomesticStandingOrderId" },
  { name: "create_file_payment_consent", summary: "Create a file payment consent", hasBody: true },
  { name: "get_file_payment_consent", summary: "Read a file payment consent", pathParam: "ConsentId" },
  { name: "get_file_payment_consent_file", summary: "Read the file attached to a file payment consent", pathParam: "ConsentId" },
  { name: "create_file_payment_consent_file", summary: "Upload the file for a file payment consent", pathParam: "ConsentId", hasBody: true },
  { name: "create_file_payment", summary: "Create a file payment", hasBody: true },
  { name: "get_file_payment", summary: "Read a file payment", pathParam: "FilePaymentId" },
  { name: "get_file_payment_details", summary: "Read the payment details of a file payment", pathParam: "FilePaymentId" },
  { name: "get_file_payment_report_file", summary: "Read the report file of a file payment", pathParam: "FilePaymentId" },
  { name: "create_international_payment_consent", summary: "Create an international payment consent", hasBody: true },
  { name: "get_international_payment_consent", summary: "Read an international payment consent", pathParam: "ConsentId" },
  { name: "get_international_payment_consent_funds_confirmation", summary: "Check funds availability for an international payment consent", pathParam: "ConsentId" },
  { name: "create_international_payment", summary: "Create an international payment", hasBody: true },
  { name: "get_international_payment", summary: "Read an international payment", pathParam: "InternationalPaymentId" },
  { name: "get_international_payment_details", summary: "Read the payment details of an international payment", pathParam: "InternationalPaymentId" },
  { name: "create_international_scheduled_payment_consent", summary: "Create an international scheduled payment consent", hasBody: true },
  { name: "get_international_scheduled_payment_consent", summary: "Read an international scheduled payment consent", pathParam: "ConsentId" },
  { name: "get_international_scheduled_payment_consent_funds_confirmation", summary: "Check funds availability for an international scheduled payment consent", pathParam: "ConsentId" },
  { name: "create_international_scheduled_payment", summary: "Create an international scheduled payment", hasBody: true },
  { name: "get_international_scheduled_payment", summary: "Read an international scheduled payment", pathParam: "InternationalScheduledPaymentId" },
  { name: "get_international_scheduled_payment_details", summary: "Read the payment details of an international scheduled payment", pathParam: "InternationalScheduledPaymentId" },
  { name: "create_international_standing_order_consent", summary: "Create an international standing order consent", hasBody: true },
  { name: "get_international_standing_order_consent", summary: "Read an international standing order consent", pathParam: "ConsentId" },
  { name: "create_international_standing_order", summary: "Create an international standing order", hasBody: true },
  { name: "get_international_standing_order", summary: "Read an international standing order", pathParam: "InternationalStandingOrderPaymentId" },
  { name: "get_international_standing_order_details", summary: "Read the payment details of an international standing order", pathParam: "InternationalStandingOrderPaymentId" },
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/**
 * Error result for a failed tool call.
 *
 * The message is redacted and the raw error body is dropped so that an OAuth
 * bearer token can never leak through the MCP transport.
 */
function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Copy an untrusted object, dropping prototype-polluting keys. */
function asRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(value)) {
    if (key === "__proto__" || key === "constructor" || key === "prototype") {
      continue;
    }
    out[key] = (value as Record<string, unknown>)[key];
  }
  return out;
}

function requiredString(input: Record<string, unknown>, key: string): string {
  const value = input[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing or invalid "${key}"`);
  }
  return value;
}

function toJson(value: unknown): JsonValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => toJson(entry));
  }
  if (typeof value === "object") {
    const out: Record<string, JsonValue> = {};
    for (const key of Object.keys(value)) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        continue;
      }
      out[key] = toJson((value as Record<string, unknown>)[key]);
    }
    return out;
  }
  return null;
}

function pickHeaders(input: Record<string, unknown>): FapiHeaders {
  const headers: { -readonly [K in keyof FapiHeaders]: FapiHeaders[K] } = {};
  for (const key of HEADER_FIELDS) {
    const value = input[key];
    if (typeof value === "string" && value.length > 0) {
      headers[key] = value;
    }
  }
  return headers;
}

/** Path parameter schema: bounded length and free of traversal sequences. */
function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine((value: string) => {
      try {
        assertSafePathParam(name, value);
        return true;
      } catch {
        return false;
      }
    }, `${name} must not contain path separators, traversal sequences or control characters`)
    .describe(`${name} path parameter`);
}

/** Request body schema: bounded, prototype-pollution free JSON. */
const bodySchema: z.ZodTypeAny = z.unknown().refine((value: unknown) => {
  try {
    assertSafeJson(value, "body");
    return true;
  } catch {
    return false;
  }
}, "body must be bounded, acyclic JSON without prototype-polluting keys");

function schemaFor(pathParam: string | undefined, hasBody: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...headerShape };
  if (pathParam) {
    shape[pathParam] = pathParamSchema(pathParam);
  }
  if (hasBody) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

/** One resolved tool descriptor: the row joined with its OpenAPI operation. */
interface ToolEntry {
  readonly row: ToolRow;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function placeholders(path: string): readonly string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "");
}

/** Join the tool rows with `SDK_ENDPOINTS` positionally (both cover 100% of the spec). */
function resolveEntries(): readonly ToolEntry[] {
  return TOOL_ROWS.map((row, index) => {
    const endpoint = SDK_ENDPOINTS[index];
    if (!endpoint) {
      throw new Error("tool table does not match the endpoint manifest");
    }
    return { row, method: endpoint.method, path: endpoint.path, operationId: endpoint.operationId };
  });
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every tool validates its input with a strict Zod schema, then calls the SDK
 * through the generic `request` method so the SDK's URL, header and payload
 * hardening applies to MCP traffic too.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return resolveEntries().map((entry): McpTool => {
    const { row, method, path, operationId } = entry;
    const paramNames = placeholders(path);
    const pathParam = row.pathParam ?? paramNames[0];
    const schema = schemaFor(pathParam, row.hasBody === true);
    return {
      name: row.name,
      description: `${row.summary} (${method} ${path}).`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error("Invalid input for tool " + row.name));
        }
        const data = asRecord(parsed.data);
        try {
          const params: Record<string, string> = {};
          for (const name of paramNames) {
            params[name] = requiredString(data, name);
          }
          const body = row.hasBody === true ? toJson(data.body ?? {}) : undefined;
          const result = await client.request(method, path, params, body, pickHeaders(data));
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient, options: ClientOptions = {}): McpServer {
  void options;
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
