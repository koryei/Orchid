import { z } from "zod";
import { ApiError, XeroPayrollAuClient, type ClientOptions, type RequestOptions } from "./client";
import { assertSafe, isForbiddenKey, redact, redactValue, MAX_STRING } from "./guard";
import { isWrite, parseRoutes, toolName, type Route } from "./table";
import type { APIException, JsonValue } from "./types";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
  readonly structuredContent?: unknown;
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

/** Semantic MCP server exposing every operation of the Xero Payroll AU API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-xero.com-xero-payroll-au-2.9.4-openapi";
const SERVER_VERSION = "2.9.4";

/** Recursive JSON payload accepted by write operations. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([
    z.string().max(MAX_STRING),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonValue),
    z.record(jsonValue),
  ])
);

const NO_CONTROL = /^[^\r\n\u0000-\u001f\u007f]*$/;

const TENANT = z
  .string()
  .min(1)
  .max(128)
  .regex(NO_CONTROL, "must not contain CRLF or control characters")
  .optional()
  .describe("Xero tenant id (Xero-Tenant-Id header)");
const ID = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[A-Za-z0-9-]+$/, "must be a plain identifier without slashes")
  .describe("Xero resource id (example: 4ff1e5cc-9835-40d5-bb18-09fdb118db9c)");

const readShape = {
  tenantId: TENANT,
  ifModifiedSince: z
    .string()
    .min(1)
    .max(64)
    .regex(NO_CONTROL, "must not contain CRLF or control characters")
    .optional()
    .describe("Only records created or modified since this timestamp will be returned"),
  where: z.string().min(1).max(1024).optional().describe('Filter by a field, e.g. Status=="ACTIVE"'),
  order: z.string().min(1).max(256).optional().describe("Order by a field, e.g. EmailAddress%20DESC"),
  page: z.number().int().positive().max(1_000_000).optional().describe("Page number, up to 100 objects per call"),
};

const readSchema = z.object(readShape).strict();

const productsSchema = z
  .object({
    tenantId: TENANT,
    ABN: z.string().min(1).max(32).optional().describe("The ABN of the Regulated SuperFund"),
    USI: z.string().min(1).max(32).optional().describe("The USI of the Regulated SuperFund"),
  })
  .strict();

/**
 * Build a strict input schema for one route: a key per path parameter, the
 * JSON body for writes, and the shared read filters for collection reads.
 */
function schemaFor(route: Route): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of route.params) {
    shape.id = ID.describe(`${param} of the resource`);
  }
  shape.tenantId = TENANT;
  if (isWrite(route)) {
    shape.body = z
      .union([z.record(jsonValue), z.array(z.record(jsonValue))])
      .describe("JSON request payload");
    return z.object(shape).strict();
  }
  if (route.path === "/SuperfundProducts") {
    shape.ABN = z.string().min(1).max(32).optional().describe("The ABN of the Regulated SuperFund");
    shape.USI = z.string().min(1).max(32).optional().describe("The USI of the Regulated SuperFund");
    return z.object(shape).strict();
  }
  if (route.params.length === 0 && route.path !== "/Settings") {
    Object.assign(shape, readShape);
  }
  if (route.path === "/Settings") {
    shape.ifModifiedSince = readShape.ifModifiedSince;
  }
  return z.object(shape).strict();
}

/** Serialise a result without ever throwing on a hostile value. */
function safeJson(data: unknown): string {
  try {
    return JSON.stringify(redactValue(data)) ?? "null";
  } catch {
    return JSON.stringify(String(data));
  }
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? redact(data) : safeJson(data);
  return { content: [{ type: "text", text }], structuredContent: redactValue(data) };
}

function errorResult(error: unknown): McpToolResult {
  const status = error instanceof ApiError ? error.status : 0;
  const message = error instanceof Error ? error.message : "Unknown error";
  const body = error instanceof ApiError ? error.body : undefined;
  const detail = body === undefined ? message : `${message} — ${safeJson(body)}`;
  const text = redact(status > 0 ? `${status}: ${detail}` : detail);
  return { content: [{ type: "text", text }], isError: true };
}

/** Validate `input` with the size/depth guards and tool schema, then run the SDK call. */
async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  try {
    assertSafe(input, "tool input");
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Positional arguments for one route: `path params, body?, options?`. */
function argsFor(route: Route, parsed: Record<string, unknown>): unknown[] {
  const args: unknown[] = [];
  for (const param of route.params) {
    args.push(parsed.id);
  }
  if (isWrite(route)) {
    args.push(parsed.body);
  }
  const options: Record<string, unknown> = {};
  for (const key of ["tenantId", "ifModifiedSince", "where", "order", "page", "ABN", "USI"]) {
    if (isForbiddenKey(key)) continue;
    if (parsed[key] !== undefined) {
      options[key] = parsed[key];
    }
  }
  args.push(options as RequestOptions);
  return args;
}

function describeRoute(route: Route): string {
  const verb = isWrite(route) ? "Writes" : "Reads";
  const params = route.params.length > 0 ? ` for a single resource by ${route.params.join(", ")}` : "";
  return `${verb} \`${route.path}\`${params} (${route.method} ${route.path}).`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: XeroPayrollAuClient): readonly McpTool[] {
  return parseRoutes().map((route): McpTool => {
    const inputSchema = schemaFor(route);
    return {
      name: toolName(route.operationId),
      description: describeRoute(route),
      method: route.method,
      path: route.path,
      operationId: route.operationId,
      inputSchema,
      handler: (input) =>
        run(inputSchema, input, async (parsed) => {
          const call = client as unknown as {
            call(route: Route, args: unknown[]): Promise<unknown>;
          };
          return call.call(route, argsFor(route, parsed));
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: XeroPayrollAuClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new XeroPayrollAuClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new XeroPayrollAuClient());

/** The `APIException` payload shape documented for 400 responses. */
export type BadRequest = APIException;

export { productsSchema, readSchema };

export type { ClientOptions };
