import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-network-expressroutecircuit-2019-07-01-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_INPUT_DEPTH = 64;
const MAX_INPUT_NODES = 200_000;
const MAX_INPUT_STRING = 1_000_000;

const DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Subscription credentials that uniquely identify the Microsoft Azure subscription",
  resourceGroupName: "The name of the resource group",
  circuitName: "The name of the express route circuit",
  authorizationName: "The name of the authorization",
  peeringName: "The name of the peering",
  connectionName: "The name of the express route circuit connection",
  devicePath: "The path of the device",
};

const PATH_PARAM = /\{(\w+)\}/g;

const apiVersionField = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-07-01");

const bodyField = z.record(z.unknown()).describe("Request payload serialized as JSON");

/** Parameter names of a route template, in path order. */
function paramNames(path: string): string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

/** Strict Zod object with one bounded string field per path parameter. */
function inputSchema(path: string, hasBody: boolean): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of paramNames(path)) {
    shape[name] = z.string().min(1).max(512).describe(DESCRIPTIONS[name] ?? name);
  }
  shape.apiVersion = apiVersionField;
  if (hasBody) {
    shape.body = bodyField;
  }
  return z.object(shape).strict();
}

/** `ExpressRouteCircuits_Get` becomes `express_route_circuits_get`. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_/g, " ")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .join("_");
}

/** `ExpressRouteCircuits_Get` becomes `expressRouteCircuitsGet`. */
function methodName(operationId: string): string {
  return operationId[0]!.toLowerCase() + operationId.slice(1).replace("_", "");
}

/**
 * Iteratively bound the raw tool input before Zod walks it, so hostile
 * deep-nesting or oversized payloads cannot exhaust the stack or memory.
 */
function inspectInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input exceeds the maximum node count";
    }
    if (entry.depth > MAX_INPUT_DEPTH) {
      return "Input exceeds the maximum nesting depth";
    }
    const value = entry.value;
    if (typeof value === "string" && value.length > MAX_INPUT_STRING) {
      return "Input string exceeds the maximum length";
    }
    if (value !== null && typeof value === "object") {
      if (Array.isArray(value)) {
        for (const item of value) {
          stack.push({ value: item, depth: entry.depth + 1 });
        }
      } else {
        const record = value as Record<string, unknown>;
        for (const key of Object.keys(record)) {
          stack.push({ value: record[key], depth: entry.depth + 1 });
        }
      }
    }
  }
  return null;
}

/** Remove credentials from free-form error text before it leaves the server. */
function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',;]+/gi, "Bearer [redacted]")
    .replace(
      /("(?:authorizationKey|sharedKey|serviceKey|accessToken|authResourceGuid|clientSecret)"\s*:\s*")[^"]*"/gi,
      '$1[redacted]"'
    );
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
      content: [{ type: "text", text: redactSecrets(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: redactSecrets(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

type Callable = (params: Record<string, unknown>, body?: unknown) => Promise<unknown>;

async function run(schema: z.ZodTypeAny, input: unknown, call: Callable): Promise<McpToolResult> {
  const problem = inspectInput(input);
  if (problem !== null) {
    return { content: [{ type: "text", text: `Invalid input: ${problem}` }], isError: true };
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  const { body, ...params } = parsed.data as Record<string, unknown>;
  try {
    return textResult(await call(params, body));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const methods = client as unknown as Record<string, Callable>;
  return SDK_ENDPOINTS.map(({ method, path, operationId }) => {
    const hasBody = method === "PUT" || method === "PATCH";
    const schema = inputSchema(path, hasBody);
    return {
      name: toolName(operationId),
      description: `${operationId.replace("_", " ")}: ${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input: unknown) => run(schema, input, methods[methodName(operationId)]!.bind(client)),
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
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
