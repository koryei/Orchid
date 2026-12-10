import { z } from "zod";
import { ApiError, OrchidClient, pathParamNames, type CallParams, type ClientOptions } from "./client";
import { ENDPOINT_ROWS, PATHS } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Data2CRM.API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-data2crm.com-1-swagger";
const SERVER_VERSION = "0.0.1";

const queryValue = z.union([z.string(), z.number(), z.boolean()]);
const headerName = z.string().regex(/^[^:\r\n]+$/, "Invalid header name");
const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]);

/** Strict input schema for one operation: path params, query, headers and body. */
export function inputSchemaFor(template: string, hasBody: 0 | 1): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  const paramShape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    paramShape[name] = z.union([z.string(), z.number()]).describe(`Path parameter ${name}`);
  }
  if (Object.keys(paramShape).length > 0) {
    shape.path = z.object(paramShape).strict().describe("Path parameters");
  }
  shape.query = z.record(z.string(), queryValue).optional().describe("Query-string parameters");
  shape.headers = z.record(headerName, z.string()).optional().describe("Extra request headers");
  if (hasBody === 1) {
    shape.body = bodySchema.optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text === undefined ? "null" : text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function camel(segment: string): string {
  return segment
    .split(/[^a-zA-Z0-9]+/)
    .filter((part) => part.length > 0)
    .map((part, index) =>
      index === 0 ? part.toLowerCase() : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
    )
    .join("");
}

function upperFirst(value: string): string {
  return value.length === 0 ? value : value.charAt(0).toUpperCase() + value.slice(1);
}

/** Semantic tool name derived from the HTTP method and path template. */
export function toolName(method: string, template: string): string {
  const parts = template
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => (segment.startsWith("{") ? `by${upperFirst(camel(segment.slice(1, -1)))}` : camel(segment)));
  return `${method.toLowerCase()}_${parts.join("_")}`;
}

async function run(
  schema: z.ZodObject<z.ZodRawShape>,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Record<string, unknown>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map(([method, pathIndex, operationId, tag, hasBody]) => {
    const template = PATHS[pathIndex] ?? "";
    const schema = inputSchemaFor(template, hasBody);
    return {
      name: toolName(method, template),
      description: `${method} ${template} - ${tag} operation (${operationId})`,
      method,
      path: template,
      operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed) => {
          const params: CallParams = {
            path: (parsed.path as Record<string, string | number> | undefined) ?? {},
            query: (parsed.query as Record<string, string | number | boolean> | undefined) ?? {},
            headers: (parsed.headers as Record<string, string> | undefined) ?? {},
            body: parsed.body,
          };
          return client.invoke(method, template, params);
        }),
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
