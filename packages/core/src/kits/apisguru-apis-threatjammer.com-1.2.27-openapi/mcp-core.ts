/**
 * Semantic MCP server over the ThreatJammer.com User API SDK.
 *
 * Tools are declared as table rows ({@link ToolDefinition}); the strict Zod
 * input schema of each tool is generated from its parameter rows and the
 * handler fans a validated input out into path, query, body and form parts of
 * one SDK request.
 */
import { z } from "zod";
import { ApiError } from "./client-core";
import type { OrchidClient } from "./client-core";
import { assertSafeKey, redactToken } from "./guards";
import type { ParamDef } from "./mcp-params";
import type { QueryValue, RequestOptions, RequestSpec } from "./types";
import type { ToolDefinition } from "./tool-def";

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

/** Semantic MCP server exposing every operation of the ThreatJammer User API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Successful tool result carrying the payload as text. */
export function textResult(data: unknown): McpToolResult {
  const textValue = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: textValue }] };
}

/** Failed tool result; the HTTP status prefixes the redacted message. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safe = redactToken(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safe}` : safe }],
    isError: true,
  };
}

/** Strict object schema assembled from one operation's parameter rows. */
export function inputSchemaOf(params: readonly ParamDef[]): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of params) {
    assertSafeKey(param.key);
    shape[param.key] = param.schema;
  }
  return z.object(shape).strict();
}

/** Split one validated input into path, query, body and form request parts. */
export function buildSpec(
  method: string,
  path: string,
  params: readonly ParamDef[],
  input: Record<string, unknown>
): RequestSpec {
  const pathParams: Record<string, string | number> = {};
  const query: Record<string, QueryValue> = {};
  const bodyFields: Record<string, unknown> = {};
  const bodyKeys: string[] = [];
  let form: FormData | undefined;

  for (const param of params) {
    const value = input[param.key];
    if (value === undefined) {
      continue;
    }
    assertSafeKey(param.key);
    if (param.location === "path") {
      if (typeof value === "string" || typeof value === "number") {
        pathParams[param.key] = value;
      }
    } else if (param.location === "query") {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[param.key] = value;
      }
    } else if (param.location === "body") {
      bodyFields[param.key] = value;
      bodyKeys.push(param.key);
    } else if (value instanceof Blob) {
      form = new FormData();
      form.set("csv_file", value);
    }
  }

  let body: unknown;
  if (bodyKeys.length === 1) {
    const only = bodyKeys[0];
    body = only === undefined ? undefined : bodyFields[only];
  } else if (bodyKeys.length > 1) {
    body = bodyFields;
  }

  return { method, path, pathParams, query, body, form };
}

/** Bind one declarative endpoint definition to a concrete SDK client. */
export function createTool(client: OrchidClient, definition: ToolDefinition): McpTool {
  const schema = inputSchemaOf(definition.params);
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const options: RequestOptions = {};
      try {
        const spec = buildSpec(
          definition.method,
          definition.path,
          definition.params,
          parsed.data as Record<string, unknown>
        );
        return textResult(await client.request<unknown>(spec, options));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient, definitions: readonly ToolDefinition[]): readonly McpTool[] {
  return definitions.map((definition) => createTool(client, definition));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(
  client: OrchidClient,
  definitions: readonly ToolDefinition[],
  name: string,
  version: string
): McpServer {
  const tools = createMcpTools(client, definitions);
  return {
    name,
    version,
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
