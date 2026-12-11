import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type QueryValue, type RequestBody } from "./client";
import { ROUTES, pathParams, type Route } from "./routes";
import { findUnsafeKey, inspectPayload, redactTokens } from "./security";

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

/** Semantic MCP server exposing every operation of the IBM Containers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bluemix.net-containers-3.0.0-openapi";
const SERVER_VERSION = "0.0.1";
const TRAVERSAL = /%2e|%2f|%5c/i;

/** Bounded, traversal-safe identifier schema for a path parameter. */
function referenceSchema(description: string, max: number): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
    .refine(
      (value) => !value.includes("..") && !value.includes("\\") && !TRAVERSAL.test(value),
      "Path traversal sequences are not allowed"
    )
    .describe(description);
}

/**
 * JSON request body schema: rejects prototype-pollution keys, oversized or
 * deeply nested payloads before the object is materialised, then accepts any
 * documented JSON object.
 */
const jsonBody = z
  .unknown()
  .superRefine((value, ctx) => {
    const unsafeKey = findUnsafeKey(value);
    if (unsafeKey !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe object key rejected: ${unsafeKey}` });
      return;
    }
    const issue = inspectPayload(value);
    if (issue !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  })
  .pipe(z.object({}).passthrough())
  .describe("JSON request body as documented for this operation");

/** Schema of a `{placeholder}` path parameter, derived from its name. */
function pathSchema(name: string): z.ZodTypeAny {
  if (name === "namespace") {
    return z
      .string()
      .min(4)
      .max(30)
      .regex(/^[a-z0-9][a-z0-9_]*$/)
      .describe("Registry namespace: 4-30 lowercase letters, digits or underscores");
  }
  if (name === "ip") {
    return referenceSchema("Public IP address allocated to the space", 64);
  }
  if (name === "id") {
    return referenceSchema("Unique identifier of the container or image", 256);
  }
  return referenceSchema("Name or unique ID of the container, group, volume or file share", 256);
}

/** Schemas of query parameters, derived from their name and the operation. */
function querySchema(route: Route, name: string): z.ZodTypeAny {
  if (name === "t" && route.operationId === "buildImage") {
    return z
      .string()
      .min(1)
      .max(512)
      .describe("Target tag: registry.ng.bluemix.net/<namespace>/<image>:<tag>");
  }
  switch (name) {
    case "t":
      return z
        .number()
        .int()
        .min(0)
        .max(600)
        .optional()
        .describe("Seconds to wait before the container action is applied");
    case "all":
      return z
        .union([z.boolean(), z.string().max(8)])
        .optional()
        .describe("Include every item, whatever its state");
    case "force":
      return z
        .union([z.boolean(), z.string().max(8)])
        .optional()
        .describe("Force the operation on running resources (true/false)");
    case "filters":
      return z.string().max(1024).optional().describe("Filter by environment variable key or value");
    case "q":
      return z.boolean().optional().describe("Show verbose build output");
    case "nocache":
      return z.boolean().optional().describe("Do not use the build cache");
    case "pull":
      return z.boolean().optional().describe("Always pull a newer base image");
    case "fsName":
      return z.string().min(1).max(256).optional().describe("File share hosting the volume");
    case "name":
      return z.string().min(1).max(128).describe("Name of the container, volume or tag");
    default:
      return z.string().max(256).optional().describe(`Query parameter ${name}`);
  }
}

function snakeCase(operationId: string): string {
  return operationId.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactTokens(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: redactTokens(`Invalid input: ${issues.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: redactTokens(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

async function runTool(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: unknown) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: unknown;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function invoke(client: OrchidClient, route: Route, parsed: unknown): Promise<unknown> {
  const value = parsed as Record<string, unknown>;
  const path: Record<string, string> = {};
  for (const name of pathParams(route.path)) {
    path[name] = String(value[name]);
  }
  const query: Record<string, QueryValue> = {};
  for (const name of route.query) {
    const entry = value[name];
    if (entry !== undefined && entry !== null) {
      query[name] = entry as QueryValue;
    }
  }
  const body = route.body === null ? undefined : (value.body as RequestBody);
  return client.call(route.operationId, { path, query, body });
}

interface ToolRow {
  readonly route: Route;
  readonly name: string;
  readonly inputSchema: z.ZodTypeAny;
}

const TOOL_ROWS: readonly ToolRow[] = ROUTES.map((route) => {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(route.path)) {
    shape[name] = pathSchema(name);
  }
  for (const name of route.query) {
    shape[name] = querySchema(route, name);
  }
  if (route.body === "json") {
    shape.body = jsonBody;
  } else if (route.body === "raw") {
    shape.body = z.string().min(1).describe("Gzipped tar archive containing a Dockerfile at its root");
  }
  return { route, name: snakeCase(route.operationId), inputSchema: z.object(shape).strict() };
});

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_ROWS.map(
    (row): McpTool => ({
      name: row.name,
      description: `${row.route.operationId} (${row.route.method} ${row.route.path})`,
      method: row.route.method,
      path: row.route.path,
      operationId: row.route.operationId,
      inputSchema: row.inputSchema,
      handler: (input) => runTool(row.inputSchema, input, (parsed) => invoke(client, row.route, parsed)),
    })
  );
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactTokens(name)}` }], isError: true };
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
