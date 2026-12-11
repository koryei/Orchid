import { z } from "zod";
import { ApiError, OrchidClient, type HeadResult, type OperationRequest } from "./client";
import { ROWS } from "./endpoints";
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

/** Derive the snake_case MCP tool name from an operation id. */
export function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Placeholder names of a path template, in order. */
function pathParams(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

const apiVersionSchema = z
  .string()
  .optional()
  .describe("The API version to use with the HTTP request, defaults to 2024-03-15-preview");

const filterSchema = z
  .string()
  .optional()
  .describe("OData filter parameter ($filter) applied to the collection");

const ifMatchSchema = z
  .string()
  .optional()
  .describe("If-Match header: perform the operation only if the resource ETag matches");

const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe("If-None-Match header: perform the operation only if the resource ETag differs");

const bodySchema = z
  .unknown()
  .optional()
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
    const value = str(input, name);
    if (value !== undefined) {
      pathValues[name] = value;
    }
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

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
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
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        const result = await client.execute(method, path, toRequest(method, path, parsed as Input));
        return textResult(result);
      } catch (error) {
        return errorResult(error);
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

/** Status and headers returned by a HEAD operation, re-exported for tool consumers. */
export type { HeadResult };
