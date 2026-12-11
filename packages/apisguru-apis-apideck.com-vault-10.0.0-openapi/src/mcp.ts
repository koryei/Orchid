import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  operationOf,
  type ClientOptions,
} from "./client";
import { ROWS, snake } from "./endpoints";
import { jsonObjectSchema, segmentSchema } from "./schema";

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

/** Semantic MCP server exposing every operation of the Apideck Vault API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-apideck.com-vault-10.0.0-openapi";
const SERVER_VERSION = "10.0.0";

const scalar = z.union([z.string().max(512), z.number().finite(), z.boolean()]);

const paging = {
  cursor: z.string().min(1).max(512).optional().describe("Cursor from meta.cursors"),
  limit: z.number().int().min(1).max(200).optional().describe("Page size, 1-200"),
};

const redirectUri = z
  .string()
  .min(1)
  .max(2_048)
  .refine((value) => /^https?:\/\//i.test(value), { message: "redirectUri must be http(s)" });

/**
 * Query parameters per operation, keyed by operationId and spelled the way
 * callers write them (camelCase). Required fields simply omit `.optional()`.
 */
const QUERY: Readonly<Record<string, Readonly<Record<string, z.ZodTypeAny>>>> = {
  connectionsAuthorize: {
    state: z.string().min(1).max(256),
    redirectUri,
    scope: z.array(z.string().min(1).max(128)).max(32).optional(),
  },
  connectionsCallback: { state: z.string().min(1).max(256), code: z.string().min(1).max(2_048) },
  connectionsRevoke: { state: z.string().min(1).max(256), redirectUri },
  connectionsAll: { api: z.string().min(1).max(64).optional(), configured: z.boolean().optional() },
  consumersAll: { ...paging },
  logsAll: {
    filter: z
      .record(
        z
          .string()
          .min(1)
          .max(128)
          .refine((key) => key !== "__proto__" && key !== "constructor" && key !== "prototype", {
            message: "Unsafe object key",
          }),
        scalar
      )
      .refine((value) => Object.keys(value).length <= 32, { message: "Filter too large" })
      .optional(),
    ...paging,
  },
  consumerRequestCountsAll: {
    startDatetime: z.string().min(1).max(64),
    endDatetime: z.string().min(1).max(64),
  },
};

function inputSchemaFor(path: string, operationId: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1] ?? "";
    shape[name.replace(/_([a-z])/g, (_m, char: string) => char.toUpperCase())] =
      segmentSchema(name);
  }
  for (const [key, schema] of Object.entries(QUERY[operationId] ?? {})) {
    shape[key] = schema;
  }
  const tokenOnly = path.endsWith("/token");
  const redirectOnly = path === "/vault/authorize/{service_id}/{application_id}";
  if (!tokenOnly && !redirectOnly) {
    shape.body = jsonObjectSchema.optional();
  }
  return z.object(shape).strict();
}

function toolDescription(method: string, path: string, operationId: string): string {
  const words = operationId.replace(/[A-Z]/g, (char) => ` ${char.toLowerCase()}`);
  return `${words} (${method} ${path}).`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = raw
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/(api[_-]?key|token|secret|password)=[^&\s]+/gi, "$1=[REDACTED]");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function call(
  client: OrchidClient,
  operationId: string,
  input: unknown,
  schema: z.ZodTypeAny
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return Promise.resolve(errorResult(new Error("Invalid input for tool schema")));
  }
  return operationOf(client, operationId).call(client, parsed.data).then(
    (value) => textResult(value),
    (error: unknown) => errorResult(error)
  );
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map(([method, path, operationId]) => {
    const schema = inputSchemaFor(path, operationId);
    return {
      name: snake(operationId),
      description: toolDescription(method, path, operationId),
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input: unknown) => call(client, operationId, input, schema),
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
    callTool: (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return Promise.resolve({
          content: [{ type: "text", text: `Unknown tool: ${name}` }],
          isError: true,
        });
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
