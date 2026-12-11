/**
 * Semantic MCP server for the Azure Batch Management API.
 *
 * The tool catalogue is derived from the shared route table, so 100% endpoint
 * parity with the SDK is structural. Every tool input is validated by a strict
 * Zod schema whose string fields are length-bounded and checked for traversal
 * and control characters, and whose body is checked for prototype-pollution
 * keys and pathological nesting before the SDK is ever called.
 */
import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import { ROUTES } from "./routes";
import { assertSafeValue, hasControlChars, isUnsafePathSegment, redact } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Batch Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchmanagement-2018-12-01-swagger";
const SERVER_VERSION = "2018-12-01";

/** Longest accepted free-text query value. */
const MAX_QUERY_TEXT = 512;
/** Longest accepted ETag header value. */
const MAX_ETAG = 256;
/** Largest accepted page size. */
const MAX_PAGE_SIZE = 1_000;

const UNSAFE_SEGMENT = "must not contain traversal sequences, slashes or control characters";
const CONTROL_CHARS = "must not contain control characters";

/** A bounded path segment that can never traverse out of its template slot. */
function segment(label: string, min: number, max: number): z.ZodType<string> {
  return z
    .string()
    .min(min)
    .max(max)
    .refine((value) => !isUnsafePathSegment(value), UNSAFE_SEGMENT)
    .describe(label);
}

/** A bounded free-text query value. */
function queryText(label: string): z.ZodType<string> {
  return z
    .string()
    .max(MAX_QUERY_TEXT)
    .refine((value) => !hasControlChars(value), CONTROL_CHARS)
    .describe(label);
}

const API_VERSION = queryText("The API version to use (defaults to 2018-12-01).").optional();

/** Schemas for every path parameter used by the API. */
const PATH_PARAM_SCHEMAS: Record<string, z.ZodTypeAny> = {
  subscriptionId: segment("The Azure subscription ID (GUID).", 1, 128).optional(),
  resourceGroupName: segment("The resource group containing the Batch account.", 1, 90),
  accountName: segment("The name of the Batch account.", 3, 24),
  applicationName: segment("The name of the application.", 1, 64),
  versionName: segment("The version of the application package.", 1, 64),
  certificateName: segment("Certificate identifier, algorithm and thumbprint separated by a dash.", 5, 45),
  poolName: segment("The pool name, unique within the Batch account.", 1, 64),
  locationName: segment("The Azure region, for example japaneast.", 1, 64),
};

/** Fallback for an unknown placeholder: still bounded and traversal-checked. */
const GENERIC_SEGMENT = segment("Path parameter.", 1, 128);

/** Optional query fields keyed by their schema field name. */
const QUERY_FIELDS: Record<string, z.ZodTypeAny> = {
  maxresults: z.number().int().positive().max(MAX_PAGE_SIZE).optional().describe("The maximum number of items to return."),
  select: queryText("Comma separated list of properties to return.").optional(),
  filter: queryText("OData filter expression.").optional(),
};

/** Optional ETag header fields keyed by their schema field name. */
const ETAG_FIELDS: Record<string, z.ZodTypeAny> = {
  ifMatch: z.string().max(MAX_ETAG).refine((value) => !hasControlChars(value), CONTROL_CHARS).optional(),
  ifNoneMatch: z.string().max(MAX_ETAG).refine((value) => !hasControlChars(value), CONTROL_CHARS).optional(),
};

/** Extra query and header fields per operation id. */
const EXTRAS: Record<string, { query: readonly string[]; headers: readonly string[] }> = {
  Application_List: { query: ["maxresults"], headers: [] },
  ApplicationPackage_List: { query: ["maxresults"], headers: [] },
  Certificate_ListByBatchAccount: { query: ["maxresults", "select", "filter"], headers: [] },
  Pool_ListByBatchAccount: { query: ["maxresults", "select", "filter"], headers: [] },
  Certificate_Update: { query: [], headers: ["ifMatch"] },
  Certificate_Create: { query: [], headers: ["ifMatch", "ifNoneMatch"] },
  Pool_Update: { query: [], headers: ["ifMatch"] },
  Pool_Create: { query: [], headers: ["ifMatch", "ifNoneMatch"] },
};

/** Query name used on the wire for each schema field. */
const WIRE_NAMES: Record<string, string> = {
  maxresults: "maxresults",
  select: "$select",
  filter: "$filter",
  ifMatch: "If-Match",
  ifNoneMatch: "If-None-Match",
};

/** HTTP methods that carry a JSON request body. */
const BODY_METHODS: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);

/**
 * A JSON body that is checked for prototype-pollution keys and for nesting or
 * size blow-ups before it reaches the SDK. The check is iterative, so a hostile
 * payload can never exhaust the stack.
 */
const SAFE_BODY = z
  .unknown()
  .superRefine((value, ctx) => {
    try {
      assertSafeValue(value, "body");
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe body",
      });
    }
  })
  .describe("The JSON request body.");

const PLACEHOLDER = /\{([^}]+)\}/g;

/** Names of the path placeholders of a template, in order. */
function placeholders(path: string): string[] {
  return Array.from(path.matchAll(PLACEHOLDER), (match) => match[1] ?? "").filter((key) => key.length > 0);
}

/** `BatchAccount_ListByResourceGroup` becomes `batch_account_list_by_resource_group`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Build an error result that never echoes a credential. */
function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const detail = error instanceof ApiError && error.body !== undefined ? ` ${JSON.stringify(error.body)}` : "";
  return {
    content: [{ type: "text", text: redact(status > 0 ? `${status}: ${message}${detail}` : message) }],
    isError: true,
  };
}

/** Build one MCP tool from a route row. */
function buildTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const pathKeys = placeholders(path);
  const extras = EXTRAS[operationId] ?? { query: [], headers: [] };
  const shape: Record<string, z.ZodTypeAny> = { apiVersion: API_VERSION };
  for (const key of pathKeys) {
    shape[key] = PATH_PARAM_SCHEMAS[key] ?? GENERIC_SEGMENT;
  }
  for (const field of extras.query) {
    shape[field] = QUERY_FIELDS[field] ?? queryText(field).optional();
  }
  for (const field of extras.headers) {
    shape[field] = ETAG_FIELDS[field] ?? queryText(field).optional();
  }
  if (BODY_METHODS.has(method)) {
    shape["body"] = SAFE_BODY.optional();
  }
  const schema = z.object(shape).strict();

  return {
    name: toolName(operationId),
    description: `Calls ${operationId} (${method} ${path}).`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const issues = parsed.error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
        return errorResult(new Error(issues.join("; ")));
      }
      const value = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const key of pathKeys) {
        const raw = value[key];
        if (typeof raw === "string") {
          pathParams[key] = raw;
        }
      }
      const query: Record<string, string | number> = {};
      const apiVersion = value["apiVersion"];
      if (typeof apiVersion === "string") {
        query["api-version"] = apiVersion;
      }
      for (const field of extras.query) {
        const raw = value[field];
        if (typeof raw === "string" || typeof raw === "number") {
          query[WIRE_NAMES[field] ?? field] = raw;
        }
      }
      const headers: Record<string, string> = {};
      for (const field of extras.headers) {
        const raw = value[field];
        if (typeof raw === "string") {
          headers[WIRE_NAMES[field] ?? field] = raw;
        }
      }
      try {
        const data = await client.send({
          method,
          path,
          pathParams,
          query,
          headers,
          body: value["body"],
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
