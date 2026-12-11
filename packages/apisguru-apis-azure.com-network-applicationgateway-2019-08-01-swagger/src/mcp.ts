import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";
import { MAX_INPUT_LENGTH, isDangerousKey } from "./security";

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

/** Semantic MCP server exposing every operation of the Application Gateway RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-applicationgateway-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_PATH_PARAM = 256;
const MAX_COLLECTION_ENTRIES = 256;
const MAX_TOOL_TEXT = 262_144;
const MAX_SCHEMA_DEPTH = 32;

/** A single path/query parameter: bounded, single-segment, no traversal. */
function pathParam(label: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM)
    .regex(/^[^/\\]+$/, "must be a single path segment")
    .refine((value) => !value.includes(".."), "must not contain parent-directory references")
    .refine((value) => !/[\r\n]/.test(value), "must not contain CR/LF")
    .describe(label);
}

/** Free-form bounded text (query values, header-like strings). */
const boundedText = z.string().max(MAX_INPUT_LENGTH);

const PATH_FIELDS: Record<string, z.ZodTypeAny> = {
  subscriptionId: pathParam(
    "Subscription credentials which uniquely identify the Microsoft Azure subscription"
  ),
  resourceGroupName: pathParam("The name of the resource group"),
  applicationGatewayName: pathParam("The name of the application gateway"),
  predefinedPolicyName: pathParam("Name of the SSL predefined policy, e.g. AppGwSslPolicy20150501"),
};

/** Depth guard for untrusted JSON so deep nesting cannot exhaust the stack. */
function withinDepth(value: unknown, limit = MAX_SCHEMA_DEPTH): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    if (entry.depth > limit) {
      return false;
    }
    if (entry.node === null || typeof entry.node !== "object") {
      continue;
    }
    const children = Array.isArray(entry.node) ? entry.node : Object.values(entry.node);
    for (const child of children) {
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
  return true;
}

/**
 * Record schema that refuses prototype-polluting keys and unbounded entry
 * counts. The guard inspects the RAW input (Zod's record parser would otherwise
 * assign `__proto__` onto the parsed object and hide it), then pipes into the
 * real record schema.
 */
function safeRecord(valueSchema: z.ZodTypeAny, label: string): z.ZodTypeAny {
  const guard = z.unknown().superRefine((value: unknown, ctx: z.RefinementCtx) => {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return;
    }
    const keys = Object.keys(value);
    if (keys.length > MAX_COLLECTION_ENTRIES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `at most ${MAX_COLLECTION_ENTRIES} entries` });
    }
    for (const key of keys) {
      if (isDangerousKey(key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `unsafe key: ${key}` });
      }
    }
  });
  return guard.pipe(z.record(valueSchema)).describe(label);
}

/** JSON-safety wrapper applied to every structured MCP input. */
function guardedJson(schema: z.ZodTypeAny, label: string): z.ZodTypeAny {
  return schema
    .refine((value) => withinDepth(value), { message: "input is too deeply nested" })
    .describe(label);
}

const subResourceSchema = z
  .object({ id: boundedText.optional().describe("Resource ID") })
  .strict();

const onDemandProbeSchema = z
  .object({
    backendAddressPool: subResourceSchema.optional().describe("Backend address pool to probe"),
    backendHttpSettings: subResourceSchema.optional().describe("Backend HTTP settings to probe"),
    host: boundedText.optional().describe("Host name to send the probe to"),
    path: boundedText.optional().describe("Relative path of probe, starting from '/'"),
    protocol: z.enum(["Http", "Https"]).optional().describe("Protocol used for the probe"),
    timeout: z.number().int().min(0).max(86_400).optional().describe("Probe timeout in seconds"),
    pickHostNameFromBackendHttpSettings: z
      .boolean()
      .optional()
      .describe("Pick host header from backend http settings"),
    match: z
      .object({
        body: boundedText.optional().describe("Body that must be contained in the health response"),
        statusCodes: z
          .array(z.string().max(64))
          .max(64)
          .optional()
          .describe("Allowed ranges of healthy status codes"),
      })
      .strict()
      .optional()
      .describe("Probe health response match configuration"),
  })
  .strict();

const applicationGatewayBodySchema = z
  .object({
    id: boundedText.optional().describe("Resource ID"),
    name: boundedText.optional().describe("Resource name"),
    type: boundedText.optional().describe("Resource type"),
    location: boundedText.optional().describe("Resource location"),
    etag: boundedText.optional().describe("A unique read-only string that changes whenever the resource is updated"),
    tags: safeRecord(z.string().max(MAX_INPUT_LENGTH), "Resource tags").optional(),
    properties: guardedJson(safeRecord(z.unknown(), "Properties of the application gateway"), "Properties").optional(),
    sku: z
      .object({
        name: z
          .enum([
            "Standard_Small",
            "Standard_Medium",
            "Standard_Large",
            "WAF_Medium",
            "WAF_Large",
            "Standard_v2",
            "WAF_v2",
          ])
          .optional()
          .describe("Name of an application gateway SKU"),
        tier: z.enum(["Standard", "WAF", "Standard_v2", "WAF_v2"]).optional().describe("Tier of an application gateway"),
        capacity: z
          .number()
          .int()
          .min(0)
          .max(125)
          .optional()
          .describe("Capacity (instance count) of an application gateway"),
      })
      .strict()
      .optional()
      .describe("SKU of an application gateway"),
    zones: z.array(z.string().max(64)).max(16).optional().describe("Availability zones of the application gateway"),
  })
  .strict();

const EXTRA_FIELDS: Record<string, z.ZodTypeAny> = {
  CreateOrUpdate: applicationGatewayBodySchema.describe(
    "Parameters supplied to create or update an application gateway"
  ),
  UpdateTags: safeRecord(z.string().max(MAX_INPUT_LENGTH), "Resource tags to apply to the application gateway"),
  BackendHealthOnDemand: onDemandProbeSchema.describe("Request body for the on-demand test probe operation"),
};

const EXPAND_DESCRIPTION = "Expands BackendAddressPool and BackendHttpSettings referenced in backend health";

/** Field name carrying the request body for one operation suffix. */
const BODY_FIELD: Record<string, string> = {
  CreateOrUpdate: "body",
  UpdateTags: "tags",
  BackendHealthOnDemand: "probe",
};

/** Zod object schema built from an endpoint row's path parameters and extras. */
export function schemaForPath(path: string, suffix: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    const key = match[1] ?? "";
    shape[key] = PATH_FIELDS[key] ?? pathParam("Path parameter");
  }
  shape.apiVersion = z
    .string()
    .max(32)
    .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/, "must look like 2019-08-01")
    .optional()
    .describe("Client API version query parameter, e.g. 2019-08-01");
  if (path.endsWith("backendhealth") || path.endsWith("getBackendHealthOnDemand")) {
    shape.expand = boundedText.optional().describe(EXPAND_DESCRIPTION);
  }
  const extra = EXTRA_FIELDS[suffix];
  if (extra !== undefined) {
    shape[BODY_FIELD[suffix] ?? "payload"] = extra;
  }
  return z.object(shape).strict();
}

/** Cap tool output so one hostile response cannot exhaust memory. */
function capText(text: string): string {
  return text.length > MAX_TOOL_TEXT ? `${text.slice(0, MAX_TOOL_TEXT)}[truncated]` : text;
}

function textResult(data: unknown): McpToolResult {
  const value = data === undefined ? null : data;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return { content: [{ type: "text", text: capText(text ?? "null") }] };
}

const BEARER_PATTERN = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{4,}/gi;
const SECRET_FIELD_PATTERN =
  /("?(?:access_token|refresh_token|client_secret|authorization|id_token|password)"?\s*[:=]\s*)"[^"]*"/gi;

/** Strip credentials from anything that is surfaced to a caller or a log. */
export function redact(text: string): string {
  return text.replace(BEARER_PATTERN, "[REDACTED]").replace(SECRET_FIELD_PATTERN, '$1"[REDACTED]"');
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => {
      const where = issue.path.join(".") || "input";
      const why = issue.message || String(issue.code);
      return `${where}: ${why}`;
    });
    return { content: [{ type: "text", text: redact(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const body = error instanceof ApiError && error.body !== undefined ? error.body : undefined;
  const detail =
    body === undefined ? "" : ` ${redact(typeof body === "string" ? body : JSON.stringify(body)).slice(0, 512)}`;
  const text = status > 0 ? `${status}: ${message}${detail}` : message;
  return { content: [{ type: "text", text: redact(text) }], isError: true };
}

function snake(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function bodyOf(suffix: string, parsed: Record<string, unknown>): unknown {
  const field = BODY_FIELD[suffix];
  if (field === undefined) {
    return undefined;
  }
  return suffix === "UpdateTags" ? { tags: parsed.tags } : parsed[field];
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const suffix = endpoint.operationId.replace(/^ApplicationGateways_/, "");
    const schema = schemaForPath(endpoint.path, suffix);
    return {
      name: snake(suffix),
      description: `${suffix} (${endpoint.method} ${endpoint.path}) on the Azure Application Gateway resource provider.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const result = schema.safeParse(input);
        if (!result.success) {
          return errorResult(result.error);
        }
        const parsed = result.data as Record<string, unknown>;
        try {
          const data = await client.call(endpoint.method, endpoint.path, parsed, bodyOf(suffix, parsed));
          return textResult(data);
        } catch (error) {
          return errorResult(error);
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name).slice(0, 128)}` }], isError: true };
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
