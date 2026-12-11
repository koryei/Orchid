import { z } from "zod";
import { ApiError, FrontDoorClient, DEFAULT_API_VERSION } from "./client";
import { ROUTES, pathParams, type Route } from "./endpoints";
import { MAX_DEPTH, MAX_PATH_PARAM, MAX_PAYLOAD_CHARS, exceedsDepth, hasPollutedKey, isSafeSegment } from "./guard";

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

/** Semantic MCP server exposing every operation of the Azure Front Door API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-frontdoor-2020-01-01-swagger";

const PARAMS: Record<string, string> = {
  subscriptionId: "Azure subscription id (defaults to the client one)",
  resourceGroupName: "Name of the resource group within the Azure subscription",
  frontDoorName: "Name of the Front Door, globally unique (5-64 characters)",
  frontendEndpointName: "Name of the frontend endpoint, unique within the Front Door",
  rulesEngineName: "Name of the Rules Engine, unique within the Front Door",
};

/** Operations whose request carries no JSON body. */
const NO_BODY = new Set(["FrontendEndpoints_DisableHttps"]);

/** Bearer credentials that must never reach a tool response. */
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

/** True when the operation accepts a JSON request body. */
function needsBody(route: Route): boolean {
  const mutating = route.method === "POST" || route.method === "PUT" || route.method === "PATCH";
  return mutating && !NO_BODY.has(route.operationId);
}

function camelToSnake(token: string): string {
  return token.replace(/([a-z0-9])([A-Z])/g, "$1_$2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2");
}

/** Snake-case tool name derived from an OpenAPI operation id. */
export function toolName(operationId: string): string {
  return operationId
    .split(/[^A-Za-z0-9]+/)
    .filter((token) => token.length > 0)
    .map(camelToSnake)
    .join("_")
    .toLowerCase();
}

/** Bounded, traversal-free JSON body schema (depth and size are capped). */
const bodySchema = z
  .record(z.unknown())
  .refine((value) => !exceedsDepth(value, MAX_DEPTH), "Payload exceeds maximum nesting depth")
  .refine((value) => JSON.stringify(value).length <= MAX_PAYLOAD_CHARS, "Payload exceeds maximum size")
  .describe("JSON request body of the operation");

/** Zod schema of an operation, generated from its path template and body flag. */
function buildSchema(route: Route): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(route.path)) {
    const base = z
      .string()
      .min(1)
      .max(MAX_PATH_PARAM)
      .refine(isSafeSegment, "Unsafe path parameter")
      .describe(PARAMS[name] ?? name);
    shape[name] = name === "subscriptionId" ? base.optional() : base;
  }
  if (needsBody(route)) {
    shape.body = bodySchema;
  }
  return z.object(shape).strict();
}

/** Strip credentials from any text surfaced to an MCP caller. */
function scrub(text: string): string {
  return text.replace(BEARER, "Bearer [redacted]");
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = scrub(status > 0 ? `${status}: ${message}` : message);
  return { content: [{ type: "text", text }], isError: true };
}

function makeTool(client: FrontDoorClient, route: Route): McpTool {
  const schema = buildSchema(route);
  const params = pathParams(route.path);
  const description =
    `${route.operationId}: ${route.method} ${route.path}` +
    (params.length > 0 ? ` (path parameters: ${params.join(", ")})` : "");

  return {
    name: toolName(route.operationId),
    description,
    method: route.method,
    path: route.path,
    operationId: route.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      if (hasPollutedKey(input)) {
        return errorResult(new Error("Prototype pollution key rejected"));
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const fields: Record<string, unknown> = { ...parsed.data };
      const body = fields.body;
      const values: Record<string, string | undefined> = {};
      for (const [key, value] of Object.entries(fields)) {
        if (key !== "body" && typeof value === "string") {
          values[key] = value;
        }
      }
      try {
        const data = await client.call(route.operationId, { params: values, body });
        return { content: [{ type: "text", text: data === undefined ? "ok" : JSON.stringify(data) }] };
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: FrontDoorClient): readonly McpTool[] {
  return ROUTES.map((route) => makeTool(client, route));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: FrontDoorClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: DEFAULT_API_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      return tool ? tool.handler(input) : { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new FrontDoorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new FrontDoorClient());
