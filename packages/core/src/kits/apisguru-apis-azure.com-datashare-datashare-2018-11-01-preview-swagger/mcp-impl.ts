/**
 * Semantic MCP server of the DataShare SDK.
 *
 * Every tool is generated from the same route table as the SDK: the input
 * schema is assembled from the path placeholders of the route (plus the
 * `api-version` / `$skipToken` query parameters and the operation body), so no
 * tool is typed out by hand.
 */
import { z } from "zod";
import { ApiError, type OrchidClient } from "./client-impl";
import { ROUTES, routePath, type Route } from "./endpoints";
import { humanize, pathParamNames, toolName } from "./naming";
import { redactSecrets } from "./guards";
import { boundedSchema } from "./input-guard";
import {
  apiVersionSchema,
  BODY_SCHEMAS,
  OPTIONAL_BODY_OPS,
  PAGED_OPS,
  PATH_PARAMS,
  skipTokenSchema,
} from "./mcp-schemas";
import type { RequestOptions } from "./models";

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

/** Semantic MCP server exposing every operation of the DataShare API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datashare-datashare-2018-11-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** One generated SDK operation method, addressed by route name. */
export type Invoker = (params: Record<string, unknown>, options?: RequestOptions) => Promise<unknown>;

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  if (typeof data === "string") {
    return { content: [{ type: "text", text: data }] };
  }
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Input schema of one operation, generated from its route. */
function schemaFor(route: Route): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(routePath(route))) {
    shape[name] = PATH_PARAMS[name] ?? z.string().min(1).describe(`The ${name} parameter`);
  }
  shape.apiVersion = apiVersionSchema;
  if (PAGED_OPS.has(route.name)) {
    shape.skipToken = skipTokenSchema;
  }
  const body = BODY_SCHEMAS[route.name];
  if (body !== undefined) {
    shape.body = OPTIONAL_BODY_OPS.has(route.name) ? body.optional() : body;
  }
  return z.object(shape).strict();
}

function toolFor(route: Route, invoke: Invoker): McpTool {
  const path = routePath(route);
  const schema = schemaFor(route);
  return {
    name: toolName(route.operationId),
    description: `${humanize(route.operationId)}: ${route.method} ${path}.`,
    method: route.method,
    path,
    operationId: route.operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, (parsed: Record<string, unknown>) => invoke(parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const methods = client as unknown as Record<string, Invoker>;
  return ROUTES.map((route) => {
    const invoke = methods[route.name];
    if (invoke === undefined) {
      throw new Error(`Missing SDK method for ${route.operationId}`);
    }
    return toolFor(route, invoke);
  });
}

/**
 * Wrap every tool schema with the bounded-input guard so oversized, deeply
 * nested or prototype-polluting MCP payloads are rejected before parsing.
 */
export function createGuardedMcpTools(client: OrchidClient): readonly McpTool[] {
  return createMcpTools(client).map((tool) => ({ ...tool, inputSchema: boundedSchema(tool.inputSchema) }));
}

function serverFrom(tools: readonly McpTool[]): McpServer {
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

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  return serverFrom(createMcpTools(client));
}

/** Build a hardened MCP server that rejects hostile payloads before parsing. */
export function createGuardedMcpServer(client: OrchidClient): McpServer {
  return serverFrom(createGuardedMcpTools(client));
}
