import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type FormFields,
  type QueryValue,
} from "./client";
import { assertBoundedInput, redactSecrets, stripUnsafeKeys } from "./security";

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

/** Semantic MCP server exposing every operation of the Kompany KYC API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-brex.io-2021.12-openapi";
const SERVER_VERSION = "0.0.1";

/** Longest accepted path parameter / header / form value. */
export const MAX_FIELD_LENGTH = 1024;
/** Longest accepted query or form key. */
export const MAX_KEY_LENGTH = 128;
/** Most entries accepted in one query/form/header record. */
export const MAX_RECORD_ENTRIES = 64;

const boundedString = z.string().max(MAX_FIELD_LENGTH);
const scalar = z.union([boundedString, z.number(), z.boolean()]);
const boundedRecord = z
  .record(scalar)
  .refine((value) => Object.keys(value).length <= MAX_RECORD_ENTRIES, {
    message: `at most ${MAX_RECORD_ENTRIES} entries are accepted`,
  });

/** Names of the `{param}` placeholders of a path template. */
export function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Build the strict, bounded Zod input schema of one operation. */
export function buildInputSchema(template: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(template)) {
    shape[name] = boundedString
      .min(1)
      .describe(`Path parameter "${name}" of the operation URL`);
  }
  shape.query = boundedRecord
    .optional()
    .describe("Query-string parameters (numbers and booleans are serialized)");
  shape.form = boundedRecord
    .optional()
    .describe("application/x-www-form-urlencoded request body fields");
  shape.headers = z
    .record(z.string().max(MAX_FIELD_LENGTH))
    .refine((value) => Object.keys(value).length <= MAX_RECORD_ENTRIES, {
      message: `at most ${MAX_RECORD_ENTRIES} headers are accepted`,
    })
    .optional()
    .describe("Extra request headers for this call");
  return z.object(shape).strict();
}

interface ParsedInput {
  query?: Record<string, string | number | boolean>;
  form?: Record<string, string | number | boolean>;
  headers?: Record<string, string>;
  [key: string]: unknown;
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly string[] = []): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw, secrets);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toQueryValueRecord(
  source: Record<string, string | number | boolean> | undefined
): Record<string, QueryValue> | undefined {
  return source === undefined ? undefined : { ...source };
}

function makeHandler(
  client: OrchidClient,
  endpoint: EndpointSpec,
  schema: z.ZodObject<z.ZodRawShape>
): (input: unknown) => Promise<McpToolResult> {
  const pathNames = pathParamNames(endpoint.path);
  return async (input: unknown): Promise<McpToolResult> => {
    try {
      assertBoundedInput(input);
    } catch (error) {
      return errorResult(error);
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(parsed.error);
    }
    const values = parsed.data as ParsedInput;
    const path: Record<string, string | number> = {};
    for (const name of pathNames) {
      const value = values[name];
      path[name] = typeof value === "number" ? value : String(value);
    }
    const form: FormFields | undefined = toQueryValueRecord(values.form);
    try {
      const data = await client.call(
        endpoint.method,
        endpoint.path,
        {
          path,
          query: toQueryValueRecord(values.query),
          form,
          headers: values.headers,
        },
        {}
      );
      return textResult(stripUnsafeKeys(data));
    } catch (error) {
      return errorResult(error, [client.accessTokenValue ?? ""]);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  return SDK_ENDPOINTS.map((endpoint) => {
    const base = snakeCase(endpoint.operationId);
    let name = base;
    let suffix = 2;
    while (used.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    const inputSchema = buildInputSchema(endpoint.path);
    return {
      name,
      description: `${endpoint.operationId} calls ${endpoint.method} ${endpoint.path} on the Kompany KYC API.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: makeHandler(client, endpoint, inputSchema),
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

export type { ClientOptions };
