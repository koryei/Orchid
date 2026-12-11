/**
 * Semantic MCP server for the Adyen Management API (v3).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are generated from the endpoint table, so parity is structural.
 */
import { z } from "zod";
import {
  ManagementServiceClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type JsonObject,
  type ManagementServiceClientConfig,
} from "./client";
import { boundedJsonProblem, isSafePathParam, isSafeQueryValue } from "./security";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ManagementServiceClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ManagementServiceClient) => Promise<unknown>;
}

let sharedClient: ManagementServiceClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ManagementServiceClient {
  if (sharedClient === null) {
    sharedClient = new ManagementServiceClient();
  }
  return sharedClient;
}

/** Replaces the shared client, for example after configuring an API key. */
export function configureSharedClient(config: ManagementServiceClientConfig): ManagementServiceClient {
  sharedClient = new ManagementServiceClient(config);
  return sharedClient;
}

/** Path parameters: bounded, traversal-free, CRLF-free strings. */
const pathParamSchema = (name: string): z.ZodTypeAny =>
  z
    .string()
    .min(1)
    .max(256)
    .refine(isSafePathParam, { message: `Unsafe path parameter ${name}` })
    .describe(`Path parameter ${name}`);

/** Query values: bounded scalars without control bytes. */
const queryValueSchema = (name: string): z.ZodTypeAny =>
  z
    .union([z.string().max(2048), z.number(), z.boolean()])
    .refine(isSafeQueryValue, { message: `Unsafe query parameter ${name}` })
    .describe(`Query parameter ${name}`);

/** Header values: bounded and CRLF-free. */
const headerValueSchema = (name: string): z.ZodTypeAny =>
  z
    .string()
    .max(8192)
    .refine((value) => !/[\r\n\u0000]/.test(value), { message: `Unsafe header value ${name}` })
    .describe(`Header parameter ${name}`);

/**
 * JSON bodies: inspected before Zod copies them, so prototype-polluting keys
 * (`__proto__`, `constructor`, `prototype`) cannot slip through object parsing.
 */
const bodySchema = (): z.ZodTypeAny =>
  z
    .custom<JsonObject>(
      (value) =>
        typeof value === "object" &&
        value !== null &&
        !Array.isArray(value) &&
        boundedJsonProblem(value) === null,
      { message: "JSON body exceeds limits or contains forbidden keys" }
    )
    .describe("JSON request body");

/**
 * Builds the strict Zod input schema of an operation: required path
 * parameters, optional query parameters and an optional JSON body.
 */
function buildInputSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of endpoint.params) {
    if (param.in === "path") {
      shape[param.name] = pathParamSchema(param.name);
    } else if (param.in === "query") {
      const base = queryValueSchema(param.name);
      shape[param.name] = param.required ? base : base.optional();
    } else {
      shape[param.name] = headerValueSchema(param.name).optional();
    }
  }
  if (endpoint.hasBody) {
    shape["body"] = bodySchema().optional();
  }
  return z.object(shape).strict();
}

/** Splits validated tool input into SDK path, query and body arguments. */
function splitInput(
  endpoint: EndpointSpec,
  input: JsonObject
): { pathParams: Record<string, string>; query: Record<string, string | number | boolean | undefined>; body: JsonObject | undefined } {
  const pathParams: Record<string, string> = {};
  const query: Record<string, string | number | boolean | undefined> = {};
  for (const param of endpoint.params) {
    const value = input[param.name];
    if (value === undefined) continue;
    if (param.in === "path") {
      pathParams[param.name] = String(value);
    } else if (param.in === "query") {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[param.name] = value;
      }
    }
  }
  const rawBody = input["body"];
  const body =
    rawBody !== null && typeof rawBody === "object" && !Array.isArray(rawBody)
      ? (rawBody as JsonObject)
      : undefined;
  return { pathParams, query, body };
}

function defineTool(endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.summary} on the Adyen Management API`,
    method: endpoint.method,
    path: endpoint.path,
    inputSchema,
    handler: (input: unknown, client?: ManagementServiceClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      const active = client ?? getSharedClient();
      const { pathParams, query, body } = splitInput(endpoint, parsed);
      return active.call(endpoint.method, endpoint.path, { pathParams, query, body });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = SDK_ENDPOINTS.map(defineTool);

const TOOL_BY_NAME = new Map<string, McpTool>(MCP_TOOLS.map((tool) => [tool.name, tool]));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return TOOL_BY_NAME.get(name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ManagementServiceClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
