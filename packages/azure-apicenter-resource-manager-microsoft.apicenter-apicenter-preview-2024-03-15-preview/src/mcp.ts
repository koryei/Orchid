import { z } from "zod";
import { ApiError, OrchidClient, type HeadResult, type OperationRequest } from "./client";
import { ROWS } from "./endpoints";
import { assertSafePayload, isSafePayload, isUnsafeKey } from "./guard";
import { PARAM_DESCRIPTIONS } from "./types";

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

/** Semantic MCP server exposing every operation of Azure API Center. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apicenter-resource-manager-microsoft.apicenter-apicenter-preview-2024-03-15-preview";
const SERVER_VERSION = "0.0.1";
const MAX_PARAM = 1_024;
const MAX_FILTER = 2_048;
const MAX_HEADER = 1_024;

/** Derive the snake_case MCP tool name from an operation id. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Placeholder names of a path template, in order. */
function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** True when a path parameter value stays inside its single path segment. */
function isSafeSegment(value: string): boolean {
  if (/[\\\u0000-\u001f\u007f]/.test(value)) {
    return false;
  }
  return !/^\.*$/.test(value);
}

/** Header-safe text: no CR, LF or NUL, bounded length. */
const headerSchema = (description: string): z.ZodTypeAny =>
  z
    .string()
    .max(MAX_HEADER)
    .refine((value) => !/[\r\n\u0000]/.test(value), "Header value must not contain CR, LF or NUL")
    .optional()
    .describe(description);

const apiVersionSchema: z.ZodTypeAny = z
  .string()
  .max(64)
  .refine((value) => /^[0-9A-Za-z.\-]+$/.test(value), "Invalid api-version")
  .optional()
  .describe("The API version to use with the HTTP request, defaults to 2024-03-15-preview");

const filterSchema: z.ZodTypeAny = z
  .string()
  .max(MAX_FILTER)
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Filter must not contain control characters")
  .optional()
  .describe("OData filter parameter ($filter) applied to the collection");

const ifMatchSchema = headerSchema(
  "If-Match header: perform the operation only if the resource ETag matches"
);

const ifNoneMatchSchema = headerSchema(
  "If-None-Match header: perform the operation only if the resource ETag differs"
);

const bodySchema: z.ZodTypeAny = z
  .unknown()
  .optional()
  .refine(isSafePayload, "Body must be a bounded, acyclic JSON value without prototype keys")
  .describe("JSON request body sent to the resource manager");

type Shape = Record<string, z.ZodTypeAny>;

const WRITE_METHODS = new Set(["PUT", "PATCH", "POST"]);

/** Build the strict input schema of one operation from its method and path. */
function schemaFor(method: string, path: string): z.ZodTypeAny {
  const shape: Shape = {};
  for (const name of pathParams(path)) {
    shape[name] = z
      .string()
      .min(1)
      .max(MAX_PARAM)
      .refine(isSafeSegment, `Unsafe path parameter: ${name}`)
      .describe(PARAM_DESCRIPTIONS[name] ?? `The ${name} path parameter.`);
  }
  shape["apiVersion"] = apiVersionSchema;
  if (method === "GET") {
    shape["filter"] = filterSchema;
  }
  if (method !== "POST") {
    shape["ifMatch"] = ifMatchSchema;
    shape["ifNoneMatch"] = ifNoneMatchSchema;
  }
  if (WRITE_METHODS.has(method)) {
    shape["body"] = bodySchema;
  }
  return z.object(shape).strict();
}

type Input = Record<string, unknown>;

function str(input: Input, key: string): string | undefined {
  const value = input[key];
  return typeof value === "string" ? value : undefined;
}

/** Translate validated tool input into an SDK operation request. */
function toRequest(method: string, path: string, input: Input): OperationRequest {
  const pathValues: Record<string, string> = {};
  for (const name of pathParams(path)) {
    if (isUnsafeKey(name)) {
      throw new Error(`Unsafe path parameter name: ${name}`);
    }
    const value = str(input, name);
    if (value !== undefined) {
      pathValues[name] = value;
    }
  }
  if (input["body"] !== undefined) {
    assertSafePayload(input["body"]);
  }
  return {
    pathParams: pathValues,
    query: {
      "api-version": str(input, "apiVersion"),
      $filter: method === "GET" ? str(input, "filter") : undefined,
    },
    headers:
      method === "POST"
        ? {}
        : { "If-Match": str(input, "ifMatch"), "If-None-Match": str(input, "ifNoneMatch") },
    body: input["body"],
  };
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

/** Convert any failure into a redacted MCP error result. */
function errorResult(error: unknown, client: OrchidClient): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: client.scrub(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text: client.scrub(text) }], isError: true };
}

/** Build one tool from a table row, bound to a client. */
function buildTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
  const inputSchema = schemaFor(method, path);
  return {
    name: toolName(operationId),
    description: `${operationId.replace(/_/g, " ")}: ${method} ${path}`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: unknown;
      try {
        if (!isSafePayload(input)) {
          return {
            content: [{ type: "text", text: "Invalid input: unsafe or oversized payload" }],
            isError: true,
          };
        }
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error, client);
      }
      try {
        const result = await client.execute(method, path, toRequest(method, path, parsed as Input));
        return textResult(result);
      } catch (error) {
        return errorResult(error, client);
      }
    },
  };
}

/**
 * Build the MCP tool catalogue bound to a specific SDK client.
 *
 * Every tool mirrors exactly one `(METHOD, path)` pair of the OpenAPI document.
 */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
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
        return {
          content: [{ type: "text", text: client.scrub(`Unknown tool: ${name}`) }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Status and headers returned by a HEAD operation, re-exported for tool consumers. */
export type { HeadResult };
