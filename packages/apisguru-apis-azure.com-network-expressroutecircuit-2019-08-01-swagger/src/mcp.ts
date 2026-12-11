import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  assertNoPrototypePollution,
  type ClientOptions,
  type EndpointSpec,
} from "./client";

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

/** Semantic MCP server exposing every operation of the ExpressRouteCircuit RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Hard ceilings that keep every schema linear-time and bounded in memory. */
const MAX_NAME_CHARS = 256;
const MAX_BODY_DEPTH = 6;

const FORBIDDEN_KEYS = new Set<string>(["__proto__", "prototype", "constructor"]);

/** Reject control characters, origin overrides and traversal in a name. */
function unsafeName(value: string): boolean {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return true;
  }
  if (value.includes("://") || value.startsWith("//")) {
    return true;
  }
  return value.split(/[\\/]+/).some((segment) => segment === "." || segment === "..");
}

const nameSchema = z
  .string()
  .min(1)
  .max(MAX_NAME_CHARS)
  .refine((value) => !unsafeName(value), {
    message: "must not contain control characters, origin overrides or path traversal",
  });

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/, "must look like 2019-08-01")
  .optional()
  .describe("Client API version query parameter, e.g. 2019-08-01");

/** One schema per path parameter name used by the OpenAPI document. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: nameSchema.describe(
    "The subscription credentials which uniquely identify the Microsoft Azure subscription"
  ),
  resourceGroupName: nameSchema.describe("The name of the resource group"),
  circuitName: nameSchema.describe("The name of the express route circuit"),
  authorizationName: nameSchema.describe("The name of the authorization"),
  peeringName: nameSchema.describe("The name of the peering"),
  connectionName: nameSchema.describe("The name of the express route circuit connection"),
  devicePath: nameSchema.describe("The path of the device"),
};

/** Parameter names declared by a templated path, in document order. */
function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Derive a strict Zod input schema from a row's path parameters and method. */
function schemaFor(ep: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { apiVersion: apiVersionSchema };
  for (const name of pathParams(ep.path)) {
    shape[name] = PARAM_SCHEMAS[name] ?? nameSchema;
  }
  if (ep.method === "PUT" || ep.method === "PATCH") {
    shape.body = z.unknown().optional();
  }
  return z.object(shape).strict();
}

/** `ExpressRouteCircuits` -> `express_route_circuits`. */
function snake(text: string): string {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** `ExpressRouteCircuits_ListAll` -> `express_route_circuits_list_all`. */
function toolName(operationId: string): string {
  const at = operationId.indexOf("_");
  if (at < 0) {
    return snake(operationId);
  }
  return `${snake(operationId.slice(0, at))}_${snake(operationId.slice(at + 1))}`;
}

/** `ExpressRouteCircuits_ListAll` -> `expressRouteCircuitsListAll` (SDK method). */
function methodName(operationId: string): string {
  const at = operationId.indexOf("_");
  const group = at < 0 ? operationId : operationId.slice(0, at);
  const operation = at < 0 ? "" : operationId.slice(at + 1);
  return group.replace(/^./, (first) => first.toLowerCase()) + operation;
}

/** Measure nesting depth without recursing unboundedly. */
function exceedsDepth(value: unknown, limit: number): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      return false;
    }
    const { node, depth } = entry;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (depth >= limit) {
      return true;
    }
    const children = Array.isArray(node) ? node : Object.values(node as Record<string, unknown>);
    for (const child of children) {
      stack.push({ node: child, depth: depth + 1 });
    }
  }
  return false;
}

function guardPayload(input: unknown): string | null {
  if (exceedsDepth(input, MAX_BODY_DEPTH)) {
    return "Invalid input: payload nesting exceeds the supported depth";
  }
  try {
    assertNoPrototypePollution(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid input";
    return `Invalid input: ${message}`;
  }
  return null;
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

const SECRET_PATTERN = /(bearer\s+)[^\s,;]+/gi;
const SECRET_ASSIGNMENT = /((?:token|secret|key|password|authorization)\s*[=:]\s*)[^\s,;&]+/gi;

/** Strip credentials from any message that leaves the process. */
function redact(message: string): string {
  return message.replace(SECRET_PATTERN, "$1[redacted]").replace(SECRET_ASSIGNMENT, "$1[redacted]");
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const guard = guardPayload(input);
  if (guard !== null) {
    return { content: [{ type: "text", text: guard }], isError: true };
  }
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

/** One bound SDK operation. */
type Operation = (params: object, body?: unknown) => Promise<unknown>;

function makeTool(client: OrchidClient, ep: EndpointSpec): McpTool {
  const name = toolName(ep.operationId);
  const method = methodName(ep.operationId);
  const schema = schemaFor(ep);
  return {
    name,
    description: `${ep.method} ${ep.path}`,
    method: ep.method,
    path: ep.path,
    operationId: ep.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, (parsed) => {
        const { body, ...params } = parsed;
        const operations = client as unknown as Record<string, Operation | undefined>;
        const operation = operations[method];
        if (operation === undefined) {
          throw new Error(`Unknown operation: ${method}`);
        }
        return operation(params, body);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((ep) => makeTool(client, ep));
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

export type { ClientOptions };
