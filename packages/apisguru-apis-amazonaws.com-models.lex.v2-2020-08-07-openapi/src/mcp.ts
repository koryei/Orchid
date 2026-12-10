import { z } from "zod";
import {
  ApiError,
  LexModelsV2Client,
  SDK_ENDPOINTS,
  type JsonObject,
  type OperationId,
  type Query,
  type QueryValue,
} from "./client";
import { TOOL_SPECS, type ToolSpec } from "./operations";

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

/** A tool listing entry returned by {@link McpServer.listTools}. */
export interface McpToolListing {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Lex V2 Models API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolListing[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

export const SERVER_NAME = "apisguru-apis-amazonaws.com-models.lex.v2-2020-08-07-openapi";
export const SERVER_VERSION = "2020-08-07";

/** Operation input document accepted as the `input` field of every tool. */
const inputDocument = z
  .record(z.unknown())
  .describe("JSON request document for the operation (the OpenAPI requestBody payload)");

/** Schema of one query parameter, derived from its OpenAPI type. */
function queryParamSchema(name: string): z.ZodTypeAny {
  switch (name) {
    case "maxResults":
      return z.string().min(1).optional().describe("Pagination limit");
    case "nextToken":
      return z.string().min(1).optional().describe("Pagination token returned by a previous call");
    case "skipResourceInUseCheck":
      return z.boolean().optional().describe("Skip the resource-in-use check before deleting");
    case "expectedRevisionId":
      return z.string().regex(/^[0-9]+$/, "Revision IDs are numeric").optional().describe("Expected policy revision ID");
    case "tagKeys":
      return z.array(z.string().min(1)).min(0).max(200).describe("Tag keys to remove");
    case "localeId":
      return z.string().min(1).optional().describe("Locale identifier filter");
    case "sessionId":
      return z
        .string()
        .regex(/^[0-9a-zA-Z._:-]+$/, "Session IDs use [0-9a-zA-Z._:-]")
        .min(2)
        .max(100)
        .optional()
        .describe("Session identifier filter");
    default:
      return z.string().min(1).optional().describe(`Query parameter \`${name}\``);
  }
}

/** Build the strict input schema of one tool. */
function buildSchema(spec: ToolSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of spec.pathParams) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\``);
  }
  for (const name of spec.queryNames) {
    shape[name] = queryParamSchema(name);
  }
  if (spec.hasInput) {
    shape.input = inputDocument.optional();
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Lowercase a name and separate words that were glued together by casing. */
function toSnakeCase(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

/** Split a validated tool input into path parameters, query and request document. */
function splitInput(
  input: Readonly<Record<string, unknown>>,
  pathParams: readonly string[],
  queryNames: readonly string[]
): { path: Record<string, string>; query: Record<string, QueryValue>; body: unknown } {
  const path: Record<string, string> = {};
  for (const name of pathParams) {
    const value = input[name];
    if (typeof value === "string") {
      path[name] = value;
    }
  }
  const query: Record<string, QueryValue> = {};
  for (const name of queryNames) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[name] = value;
    } else if (Array.isArray(value)) {
      query[name] = value.map((entry) => String(entry));
    }
  }
  return { path, query, body: input.input };
}

/**
 * Build the semantic MCP tool catalogue bound to a specific SDK client.
 *
 * Exactly one tool is produced per OpenAPI operation, so the catalogue covers
 * 100% of the endpoints declared in {@link SDK_ENDPOINTS}.
 */
export function createMcpTools(client: LexModelsV2Client): readonly McpTool[] {
  return TOOL_SPECS.map((spec) => {
    const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === spec.operationId);
    if (!endpoint) {
      throw new Error(`Unknown operation: ${spec.operationId}`);
    }
    const schema = buildSchema(spec);
    return {
      name: toSnakeCase(spec.operationId),
      description: spec.description,
      method: endpoint.method,
      path: endpoint.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: async (raw: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(raw);
        if (!parsed.success) {
          return errorResult(
            new Error(
              parsed.error.issues
                .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
                .join("; ")
            )
          );
        }
        const data = parsed.data as Readonly<Record<string, unknown>>;
        const split = splitInput(data, spec.pathParams, spec.queryNames);
        try {
          const result: JsonObject = await client.request(spec.operationId as OperationId, {
            path: split.path,
            query: split.query as Query,
            body: split.body,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: LexModelsV2Client): McpServer {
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
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new LexModelsV2Client());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new LexModelsV2Client());
