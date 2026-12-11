import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonObject,
  type OperationParams,
} from "./client";
import { pathParams } from "./endpoints";
import { FORBIDDEN_KEYS, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the OnSched Setup API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-onsched.com-setup-v1-openapi";
const SERVER_VERSION = "1.0.0";

/** Bounded scalar: caps length so oversized payloads are refused cheaply. */
const paramValue = z
  .union([z.string().min(1).max(1_024), z.number().finite(), z.boolean()])
  .describe("Bounded scalar parameter value");

/** Query keys are bounded and never prototype keys. */
const queryKey = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !FORBIDDEN_KEYS.has(key), "Forbidden query parameter name");

const queryValue = z.union([z.string().max(4_096), z.number().finite(), z.boolean(), z.null()]);

/** Body is size-capped before it is ever serialised. */
const bodyValue = z
  .unknown()
  .refine((value) => value === undefined || JSON.stringify(value ?? null).length <= 262_144, "Body too large");

function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const placeholders = pathParams(endpoint.path);
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const rawName of placeholders) {
    pathShape[rawName] = paramValue.describe(`Path parameter "${rawName}"`);
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  if (Object.keys(pathShape).length > 0) {
    shape.path = z.object(pathShape).strict().describe("Values substituted into the URL path");
  }
  shape.query = z
    .record(queryKey, queryValue)
    .optional()
    .describe("Query-string parameters; undefined, null and empty values are dropped");
  shape.body = bodyValue.optional().describe("JSON request body");
  return z.object(shape).strict();
}

function humanize(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/^./, (first) => first.toUpperCase());
}

function toolName(endpoint: EndpointSpec): string {
  return endpoint.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Errors are flattened to one line and stripped of any bearer secret. */
function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw.replace(/[\r\n]+/g, " "), [secret]);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>,
  secret?: string
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error, secret);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error, secret);
  }
}

interface ToolInput {
  path?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | null>;
  body?: unknown;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint),
      description: `${humanize(endpoint.operationId)} from ${endpoint.method} ${endpoint.path}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: (input) =>
        run(
          inputSchema,
          input,
          async (parsed): Promise<unknown> => {
            const toolInput = parsed as ToolInput;
            const params: OperationParams = {
              path: toolInput.path,
              query: toolInput.query,
              body: toolInput.body,
            };
            return client.call<unknown>(endpoint.method, endpoint.path, params);
          }
        ),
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Convenience re-export of a JSON object type used by tool handlers. */
export type { ClientOptions, JsonObject };
