/**
 * Semantic MCP server over the Event Grid SDK.
 *
 * The tool catalogue is generated from the same route table as the SDK: each
 * row becomes one tool whose Zod input schema is assembled from the row's path
 * placeholders, its paging parameters and (for body operations) its bounded
 * body schema. Nothing is typed out per endpoint by hand.
 */
import { z } from "zod";
import { R, SDK_ENDPOINTS, expand, type Route } from "./client";
import { OrchidClient } from "./engine";
import { methodName } from "./hardening";
import { BODY_SCHEMAS } from "./mcp-bodies";
import { PARAM_SCHEMAS, assertNoPrototypePollution, filter, top } from "./mcp-params";
import { errorResult, textResult, type McpTextContent, type McpToolResult } from "./mcp-result";

export type { McpTextContent, McpToolResult };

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

/** Semantic MCP server exposing every operation of the Event Grid management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PLACEHOLDER = /\{([^}]+)\}/g;

/** `{placeholder}` names of a path template, in declaration order. */
export function templateParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** `EventSubscriptions_Get` becomes `event_subscriptions_get`, the tool convention. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

type OperationCall = (...args: readonly unknown[]) => Promise<unknown>;

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertNoPrototypePollution(input);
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

/** Input shape of one route, derived from its path, paging and body needs. */
function schemaOf(row: Route, path: string): z.ZodObject<z.ZodRawShape> {
  const [, , operationId, kind] = row;
  const shape: z.ZodRawShape = {};
  for (const name of templateParamNames(path)) {
    shape[name] = PARAM_SCHEMAS[name] ?? z.string().min(1).max(256);
  }
  if (kind === 1) {
    shape.filter = filter;
    shape.top = top;
  }
  if (kind === 2) {
    shape.body = BODY_SCHEMAS[operationId] ?? z.record(z.string(), z.unknown());
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const surface = client as unknown as Record<string, OperationCall>;
  return R.map((row) => {
    const [method, template, operationId, kind] = row;
    const path = expand(template);
    const schema = schemaOf(row, path);
    const call = surface[methodName(operationId)];
    return {
      name: toolNameOf(operationId),
      description: `${operationId}: ${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema: schema,
      handler: (input: unknown) =>
        run(schema, input, async (parsed: z.infer<typeof schema>) => {
          const args: unknown[] = [];
          for (const name of templateParamNames(path)) {
            args.push(parsed[name]);
          }
          if (kind === 1) {
            args.push({ filter: parsed.filter, top: parsed.top });
          }
          if (kind === 2) {
            args.push(parsed.body);
          }
          args.push({});
          if (call === undefined) {
            throw new Error(`Unknown operation: ${operationId}`);
          }
          return call(...args);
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

/** The SDK manifest this catalogue is built from. */
export const MCP_ENDPOINTS = SDK_ENDPOINTS;
